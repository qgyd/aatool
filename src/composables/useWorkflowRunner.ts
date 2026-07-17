/**
 * useWorkflowRunner — 工作流执行引擎（渲染进程内运行）。
 *
 * 设计决策：
 * - AI 调用（LLM 流式）全部发生在渲染进程（aiService），主进程不调 LLM。
 * - RAG 检索走 knowledgeStore → IPC → 主进程向量搜索。
 * - 执行引擎放在渲染进程，直接复用 aiService + useKnowledgeStore。
 *
 * 执行逻辑：
 * 1. 从 input 节点获取输入文本
 * 2. 按拓扑顺序遍历节点：
 *    - agent 节点：调用对应 Agent 的模型，流式生成
 *    - knowledge 节点：向量检索，将结果注入上下文
 *    - condition 节点：根据表达式决定走哪条边
 *    - tool 节点：预留工具调用扩展点
 *    - output 节点：汇总输出
 */

import { ref, reactive } from 'vue'
import type { WorkflowNode, WorkflowEdge, WorkflowNodeData, WorkflowRunStatus, WorkflowNodeRunState, NodeExecutionStatus } from '@/types/workflow'
import type { Agent } from '@/types/agent'
import { aiService } from '@/services/ai-service'
import { useAgentStore } from '@/stores/useAgentStore'
import { useModelStore } from '@/stores/useModelStore'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'

export interface RunnerLog {
  nodeId: string
  nodeName: string
  type: 'info' | 'content' | 'error' | 'done'
  text: string
  timestamp: number
}

/** 节点类型 → 中文标签映射。 */
const NODE_LABELS: Record<string, string> = {
  input: '开始',
  agent: '智能体',
  knowledge: '知识库',
  tool: '工具',
  condition: '条件',
  http_request: 'HTTP 请求',
  code: '代码',
  loop: '循环',
  parallel: '并行',
  webhook: '回调',
  output: '输出',
}

export function useWorkflowRunner() {
  const agentStore = useAgentStore()
  const modelStore = useModelStore()
  const knowledgeStore = useKnowledgeStore()

  const running = ref(false)
  const abortController = ref<AbortController | null>(null)
  /** 每个节点的运行状态 */
  const nodeStates = reactive<Map<string, WorkflowNodeRunState>>(new Map())
  /** 每个节点的执行状态（画布可视化用，pending/running/success/error/skipped） */
  const nodeExecutionStatuses = ref<Record<string, NodeExecutionStatus>>({})
  /** 每个节点的错误信息（nodeId -> message） */
  const nodeErrors = ref<Record<string, string>>({})
  /** 每个节点的输出值（nodeId -> output） */
  const nodeOutputs = ref<Record<string, any>>({})
  /** 当前正在执行的节点 ID */
  const currentNodeId = ref<string | null>(null)
  /** 运行日志流 */
  const logs = ref<RunnerLog[]>([])
  /** 当前正在输出到 output 节点的累积文本 */
  const outputText = ref('')
  /** 进度跟踪 */
  const totalNodes = ref(0)
  const completedNodes = ref(0)
  /** 交互模式：start/input 节点是否弹出输入对话框 */
  const interactiveMode = ref(true)
  /** 等待用户输入的状态（为 null 时表示无需等待） */
  const pendingInput = ref<{
    nodeId: string
    nodeName: string
    variableName: string
    resolve: (value: string) => void
  } | null>(null)

  function pushLog(nodeId: string, nodeName: string, type: RunnerLog['type'], text: string) {
    logs.value.push({ nodeId, nodeName, type, text, timestamp: Date.now() })
  }

  function setNodeState(nodeId: string, status: WorkflowRunStatus, output = '', error?: string) {
    nodeStates.set(nodeId, { status, output, error })
    // 同步到画布可视化用的扁平状态
    nodeExecutionStatuses.value = {
      ...nodeExecutionStatuses.value,
      [nodeId]: status === 'idle' ? 'pending' : (status as NodeExecutionStatus),
    }
    if (error) {
      nodeErrors.value = { ...nodeErrors.value, [nodeId]: error }
    }
  }

  /** 用户提交输入值（交互式输入节点用） */
  function submitInput(value: string): boolean {
    if (!pendingInput.value) return false
    pendingInput.value.resolve(value)
    pendingInput.value = null
    return true
  }

  /** 用户取消输入（交互式输入节点用） */
  function cancelInput(): boolean {
    if (!pendingInput.value) return false
    pendingInput.value.resolve('')
    pendingInput.value = null
    // 触发 abort 让 run() 主循环的 signal.aborted 检测生效，后续节点全部跳过
    abortController.value?.abort()
    pushLog('__system__', '系统', 'info', '⏹ 用户取消了输入')
    return true
  }

  /**
   * 统一包装节点执行，处理状态变更（running → success/error/skipped）。
   * @param nodeId 节点 ID
   * @param fn 实际执行逻辑（返回最终状态）
   */
  async function runNodeWithStatus(
    nodeId: string,
    fn: () => Promise<WorkflowRunStatus>,
  ): Promise<void> {
    currentNodeId.value = nodeId
    setNodeState(nodeId, 'running')
    try {
      const finalStatus = await fn()
      if (finalStatus === 'error') {
        const err = nodeErrors.value[nodeId] || '执行失败'
        setNodeState(nodeId, 'error', '', err)
      } else {
        setNodeState(nodeId, finalStatus)
      }
    } catch (e) {
      const msg = (e as Error).message
      nodeErrors.value = { ...nodeErrors.value, [nodeId]: msg }
      setNodeState(nodeId, 'error', '', msg)
    } finally {
      if (currentNodeId.value === nodeId) currentNodeId.value = null
    }
  }

  /** 清除上次运行的残留状态 */
  function reset(nodes?: WorkflowNode[]) {
    abortController.value?.abort()
    abortController.value = null
    running.value = false
    outputText.value = ''
    logs.value = []
    nodeStates.clear()
    nodeExecutionStatuses.value = {}
    nodeErrors.value = {}
    nodeOutputs.value = {}
    pendingInput.value = null
    currentNodeId.value = null
    totalNodes.value = 0
    completedNodes.value = 0
    if (nodes) {
      for (const n of nodes) setNodeState(n.id, 'idle')
    }
  }

  /**
   * 构建执行顺序（简单的拓扑排序 + BFS）。
   * 从 input 节点开始，沿 edges 遍历。
   */
  function buildExecutionOrder(nodes: WorkflowNode[], edges: WorkflowEdge[]): WorkflowNode[] {
    const nodeMap = new Map(nodes.map(n => [n.id, n]))
    // 找到起始节点（input 类型）
    const startNodes = nodes.filter(n => n.type === 'input')
    if (startNodes.length === 0) return nodes // fallback: 全部按原序

    const adj = new Map<string, string[]>() // source -> [targets]
    for (const e of edges) {
      if (!adj.has(e.source)) adj.set(e.source, [])
      adj.get(e.source)!.push(e.target)
    }

    const visited = new Set<string>()
    const order: WorkflowNode[] = []
    const queue = [...startNodes.map(n => n.id)]

    while (queue.length > 0) {
      const id = queue.shift()!
      if (visited.has(id)) continue
      visited.add(id)
      const node = nodeMap.get(id)
      if (node) order.push(node)

      for (const nextId of adj.get(id) ?? []) {
        if (!visited.has(nextId)) queue.push(nextId)
      }
    }
    // 把没访问到的也加上（孤立节点）
    for (const n of nodes) {
      if (!visited.has(n.id)) order.push(n)
    }
    return order
  }

  /**
   * 根据条件表达式判断应该走哪条分支。
   *
   * 支持的表达式格式：
   * - contains:关键词 — 输出文本包含关键词
   * - equals:文本   — 输出文本完全匹配
   * - empty          — 输出文本为空
   *
   * @returns 匹配的 edge label（如 "yes"/"no"），或 null 都不走
   */
  function evaluateCondition(expression: string, inputText: string): string | null {
    const trimmed = inputText.trim()
    if (!trimmed) return expression === 'empty' ? 'yes' : 'no'

    if (expression.startsWith('contains:')) {
      const keyword = expression.slice(9).trim()
      return trimmed.includes(keyword) ? 'yes' : 'no'
    }
    if (expression.startsWith('equals:')) {
      const target = expression.slice(7).trim()
      return trimmed === target ? 'yes' : 'no'
    }
    // 默认：非空即 yes
    return 'yes'
  }

  /**
   * 变量替换：将字符串中的 {{var}} 占位符替换为上下文中的值。
   * 支持从上游 JSON 输出中按 key 取值，或整体作为字符串注入。
   */
  function resolveVariables(template: string, context: string): string {
    if (!template || typeof template !== 'string') return template
    const parsed = tryParseJson(context)
    return template.replace(/\{\{\s*([\w.$]+)\s*\}\}/g, (_, key: string) => {
      if (parsed && typeof parsed === 'object') {
        const val = key.split('.').reduce((acc: any, k: string) => (acc == null ? acc : acc[k]), parsed)
        if (val !== undefined) return typeof val === 'string' ? val : JSON.stringify(val)
      }
      return context
    })
  }

  /** 尝试解析 JSON，失败返回原字符串。 */
  function tryParseJson(text: string): any {
    if (typeof text !== 'string') return text
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  /** 带超时的同步/异步函数包装。 */
  function runWithTimeout<T>(fn: () => T, timeoutMs: number, signal: AbortSignal): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const err = new Error(`执行超时 (${timeoutMs / 1000}s)`)
        err.name = 'TimeoutError'
        reject(err)
      }, timeoutMs)

      if (signal.aborted) {
        clearTimeout(timer)
        const err = new Error('已停止')
        err.name = 'AbortError'
        reject(err)
        return
      }

      const onAbort = () => {
        clearTimeout(timer)
        const err = new Error('已停止')
        err.name = 'AbortError'
        reject(err)
      }
      signal.addEventListener('abort', onAbort, { once: true })

      try {
        const result = fn()
        if (result instanceof Promise) {
          result.then(
            (r) => { clearTimeout(timer); signal.removeEventListener('abort', onAbort); resolve(r) },
            (e) => { clearTimeout(timer); signal.removeEventListener('abort', onAbort); reject(e) },
          )
        } else {
          clearTimeout(timer)
          signal.removeEventListener('abort', onAbort)
          resolve(result)
        }
      } catch (e) {
        clearTimeout(timer)
        signal.removeEventListener('abort', onAbort)
        reject(e)
      }
    })
  }

  /** 循环条件判断（condition 模式）。 */
  function evaluateLoopCondition(expr: string, iter: number, context: string): boolean {
    const trimmed = expr.trim()
    if (trimmed === 'true') return true
    if (trimmed === 'false') return false
    if (trimmed.startsWith('iter<')) {
      const n = parseInt(trimmed.slice(6), 10)
      return iter < n
    }
    if (trimmed.startsWith('iter>')) {
      const n = parseInt(trimmed.slice(6), 10)
      return iter > n
    }
    if (trimmed.startsWith('contains:')) {
      return context.includes(trimmed.slice(9).trim())
    }
    // 默认：非空即 true
    return context.trim().length > 0
  }

  /** 等待 Webhook 回调（轮询 sessionStorage）。 */
  function waitForWebhook(key: string, timeoutMs: number, signal: AbortSignal): Promise<any> {
    return new Promise((resolve, reject) => {
      const start = Date.now()
      const poll = setInterval(() => {
        if (signal.aborted) {
          clearInterval(poll)
          const err = new Error('已停止')
          err.name = 'AbortError'
          reject(err)
          return
        }
        if (Date.now() - start > timeoutMs) {
          clearInterval(poll)
          const err = new Error(`Webhook 超时 (${timeoutMs / 1000}s)`)
          err.name = 'TimeoutError'
          reject(err)
          return
        }
        try {
          const raw = sessionStorage.getItem(key)
          if (raw) {
            const parsed = JSON.parse(raw)
            if (parsed.status === 'completed') {
              clearInterval(poll)
              resolve(parsed.data)
            }
          }
        } catch { /* 忽略解析错误 */ }
      }, 500)
    })
  }

  /**
   * 执行单个子节点（供 parallel 分支递归调用）。
   * 仅支持叶子类型：agent / code / http_request / knowledge / tool。
   */
  async function runSingleNode(
    node: WorkflowNode,
    upstreamOutput: string,
    signal: AbortSignal,
    onChunk?: (nodeId: string, text: string) => void,
    nodeMap?: Map<string, WorkflowNode>,
    edgeMap?: Map<string, WorkflowEdge[]>,
  ): Promise<{ output: string; error?: string }> {
    const label = node.data.label || NODE_LABELS[node.type] || node.type
    let ctx = upstreamOutput

    switch (node.type) {
      case 'agent': {
        // 优先从 node.data 读取持久化配置，兜底从 store 查找
        const nodeModel = node.data.model
        const nodeSystemPrompt = node.data.systemPrompt
        const agent = agentStore.list.find(a => a.id === node.data.agentId)
        const resolvedModel = nodeModel || agent?.model
        const resolvedSystemPrompt = nodeSystemPrompt || agent?.systemPrompt
        if (!resolvedModel) return { output: ctx, error: '未找到模型配置' }
        const modelConfig = modelStore.list.find(m => m.id === resolvedModel)
        if (!modelConfig) return { output: ctx, error: `未找到模型: ${resolvedModel}` }
        const apiKey = await modelStore.getApiKey(modelConfig.id)
        if (!apiKey) return { output: ctx, error: 'API Key 未设置' }
        const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
          { role: 'system', content: resolvedSystemPrompt || '你是一个有帮助的助手。' },
        ]
        if (ctx) messages.push({ role: 'user', content: ctx })
        let full = ''
        try {
          for await (const chunk of aiService.streamGenerate({ modelConfig, apiKey, messages, signal })) {
            if (chunk.type === 'content') { full += chunk.text; onChunk?.(node.id, chunk.text) }
            if (chunk.type === 'error') throw new Error(chunk.text)
          }
          ctx = full
        } catch (e) { return { output: full, error: (e as Error).message } }
        break
      }
      case 'http_request': {
        const httpConfig = (node.data as any).httpConfig || {}
        const { url = '', method = 'GET', headers = {}, body = '' } = httpConfig
        const resolvedUrl = resolveVariables(url, ctx)
        const resolvedBody = resolveVariables(body, ctx)
        try {
          const res = await fetch(resolvedUrl, { method, headers, body: method === 'GET' ? undefined : resolvedBody, signal })
          const data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : await res.text()
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          ctx = typeof data === 'string' ? data : JSON.stringify(data)
        } catch (e) { return { output: ctx, error: (e as Error).message } }
        break
      }
      case 'code': {
        const codeConfig = (node.data as any).codeConfig || {}
        const { language = 'javascript', code: codeStr = '', timeout: codeTimeout = 5000, envVars = {} } = codeConfig
        if (language !== 'javascript') return { output: ctx, error: `不支持的语言: ${language}` }
        try {
          const result = await runWithTimeout(() => {
            const fn = new Function('$input', '$env', '$ctx', codeStr)
            return fn(tryParseJson(ctx), { ...envVars }, { nodeId: node.id })
          }, codeTimeout, signal)
          ctx = typeof result === 'string' ? result : JSON.stringify(result)
        } catch (e) { return { output: ctx, error: (e as Error).message } }
        break
      }
      case 'knowledge': {
        const kbIds = node.data.knowledgeBaseIds || []
        try {
          const results = await knowledgeStore.vectorSearch({ knowledgeBaseIds: kbIds, query: ctx, topK: node.data.topK || 5 })
          ctx = results.map((r, i) => `[${i + 1}] ${r.documentTitle}: ${r.content}`).join('\n\n') || ctx
        } catch (e) { return { output: ctx, error: (e as Error).message } }
        break
      }
      case 'tool': {
        // 透传
        break
      }
      default:
        break
    }
    return { output: ctx }
  }

  /**
   * 运行工作流。
   *
   * @param nodes  节点列表
   * @param edges  边列表
   * @param onChunk 流式内容回调（用于实时展示）
   * @param inputOverride 对话模式下用户发送的消息，会直接注入到 input 节点，跳过弹窗等待
   */
  async function run(
    nodes: WorkflowNode[],
    edges: WorkflowEdge[],
    onChunk?: (nodeId: string, text: string) => void,
    inputOverride?: string,
  ) {
    reset(nodes)
    running.value = true
    abortController.value = new AbortController()
    const signal = abortController.value.signal

    try {
      const order = buildExecutionOrder(nodes, edges)
      totalNodes.value = order.length
      completedNodes.value = 0
      const nodeMap = new Map(nodes.map(n => [n.id, n]))
      const edgeMap = new Map<string, WorkflowEdge[]>() // source -> edges
      for (const e of edges) {
        if (!edgeMap.has(e.source)) edgeMap.set(e.source, [])
        edgeMap.get(e.source)!.push(e)
      }

      // 用于在节点间传递上下文
      let contextText = ''

      for (const node of order) {
        if (signal.aborted) break
        const label = node.data.label || NODE_LABELS[node.type] || node.type
        currentNodeId.value = node.id

        switch (node.type) {
          case 'input': {
            const variableName = (node.data as any).config?.variableName || (node.data as any).variableName || 'input'
            const defaultValue = (node.data as any).config?.defaultValue || ''

            // 如果有默认值且不是交互模式，直接使用
            if (defaultValue && !interactiveMode.value) {
              const val = String(defaultValue)
              contextText = val
              setNodeState(node.id, 'success', val)
              nodeOutputs.value = { ...nodeOutputs.value, [node.id]: val }
              pushLog(node.id, label, 'info', `✓ 输入已接收 (默认值: ${val.length} 字符)`)
              break
            }

            // 对话模式：用户已在聊天侧边栏发送消息，直接注入
            if (inputOverride !== undefined) {
              const val = String(inputOverride)
              contextText = val
              setNodeState(node.id, 'success', val)
              nodeOutputs.value = { ...nodeOutputs.value, [node.id]: val }
              pushLog(node.id, label, 'info', `✓ 输入已接收 (对话模式: ${val.length} 字符)`)
              break
            }

            // 交互模式：暂停等待用户输入
            setNodeState(node.id, 'running')
            currentNodeId.value = node.id
            pushLog(node.id, label, 'info', `▶ 输入节点：${node.data.label || '等待输入'}`)

            try {
              const userInput = await new Promise<string>((resolve) => {
                pendingInput.value = {
                  nodeId: node.id,
                  nodeName: (node.data as any).label || '输入',
                  variableName,
                  resolve,
                }
              })
              contextText = userInput
              nodeOutputs.value = { ...nodeOutputs.value, [node.id]: userInput }
              setNodeState(node.id, 'success', userInput)
              pushLog(node.id, label, 'info', `✓ 输入已接收 (${userInput.length} 字符)`)
            } catch {
              nodeErrors.value = { ...nodeErrors.value, [node.id]: '输入被取消' }
              setNodeState(node.id, 'error', '', '输入被取消')
              pushLog(node.id, label, 'error', `✗ 输入被取消`)
            }
            break
          }

          case 'agent': {
            setNodeState(node.id, 'running')
            pushLog(node.id, label, 'info', `▶ 智能体节点「${label}」开始执行...`)

            // 优先从 node.data 读取持久化的配置（避免依赖外部 store）
            const nodeModel = node.data.model
            const nodeSystemPrompt = node.data.systemPrompt
            const nodeTemperature = node.data.temperature

            // 加载 Agent 配置（兜底：node.data 为空时从 store 查找）
            const agent = agentStore.list.find(a => a.id === node.data.agentId)
            const resolvedModel = nodeModel || agent?.model
            const resolvedSystemPrompt = nodeSystemPrompt || agent?.systemPrompt
            const resolvedTemperature = nodeTemperature ?? agent?.temperature

            if (!resolvedModel) {
              setNodeState(node.id, 'error', '', `未找到模型配置（节点未持久化且智能体缺失）`)
              pushLog(node.id, label, 'error', `✗ 未找到模型配置`)
              continue
            }

            // 解析模型配置
            const modelConfig = modelStore.list.find(m => m.id === resolvedModel)
            if (!modelConfig) {
              setNodeState(node.id, 'error', '', `未找到模型: ${resolvedModel}`)
              pushLog(node.id, label, 'error', `✗ 未找到模型配置`)
              continue
            }

            // 获取 API Key
            const apiKey = await modelStore.getApiKey(modelConfig.id)
            if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
            if (!apiKey) {
              setNodeState(node.id, 'error', '', 'API Key 未设置')
              pushLog(node.id, label, 'error', `✗ API Key 未设置`)
              continue
            }

            // 构建消息（把上游 context 作为用户消息）
            const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
              { role: 'system', content: resolvedSystemPrompt || '你是一个有帮助的助手。' },
            ]
            if (contextText) {
              messages.push({ role: 'user', content: contextText })
            }

            // 如果 Agent 关联了知识库，做 RAG 注入
            if (agent && agent.knowledgeBaseIds && agent.knowledgeBaseIds.length > 0 && contextText) {
              pushLog(node.id, label, 'info', `🔍 正在检索知识库...`)
              try {
                const ragResults = await knowledgeStore.vectorSearch({
                  knowledgeBaseIds: agent.knowledgeBaseIds,
                  query: contextText,
                  topK: 5,
                })
                if (ragResults.length > 0) {
                  const augmentedMessages = aiService.buildMessagesWithRAG(
                    resolvedSystemPrompt || '',
                    [],
                    ragResults.map(r => ({
                      documentTitle: r.documentTitle || '',
                      content: r.content || '',
                      score: r.score || 0,
                    })),
                    contextText,
                  )
                  messages.length = 0
                  messages.push(...augmentedMessages)
                  pushLog(node.id, label, 'info', `📚 检索到 ${ragResults.length} 条相关知识`)
                }
              } catch (e) {
                pushLog(node.id, label, 'error', `⚠ 知识库检索失败: ${(e as Error).message}`)
              }
            }

            // abort 检查（RAG 检索后）
            if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }

            // 节点级 temperature 覆盖（若 node.data 已持久化）
            const effectiveModelConfig = (resolvedTemperature !== undefined)
              ? { ...modelConfig, temperature: resolvedTemperature }
              : modelConfig

            // 流式生成
            let fullOutput = ''
            try {
              for await (const chunk of aiService.streamGenerate({
                modelConfig: effectiveModelConfig,
                apiKey,
                messages,
                signal,
              })) {
                if (chunk.type === 'content') {
                  fullOutput += chunk.text
                  onChunk?.(node.id, chunk.text)
                }
                if (chunk.type === 'error') {
                  throw new Error(chunk.text)
                }
              }
              contextText = fullOutput
              if (signal.aborted) { setNodeState(node.id, 'error', fullOutput, '已停止'); pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
              setNodeState(node.id, 'success', fullOutput)
              pushLog(node.id, label, 'done', `✓ 生成完成 (${fullOutput.length} 字符)`)
            } catch (e) {
              if ((e as Error).name === 'AbortError') {
                setNodeState(node.id, 'error', fullOutput, '已停止')
                pushLog(node.id, label, 'info', `⏹ 已停止`)
              } else {
                setNodeState(node.id, 'error', fullOutput, (e as Error).message)
                pushLog(node.id, label, 'error', `✗ 错误: ${(e as Error).message}`)
              }
            }
            break
          }

          case 'knowledge': {
            setNodeState(node.id, 'running')
            pushLog(node.id, label, 'info', `▶ 知识库检索...`)
            try {
              const kbIds = node.data.knowledgeBaseIds || []
              const results = await knowledgeStore.vectorSearch({
                knowledgeBaseIds: kbIds,
                query: contextText,
                topK: node.data.topK || 5,
              })
              const text = results.map((r, i) => `[${i+1}] ${r.documentTitle}: ${r.content}`).join('\n\n')
              contextText = text || contextText
              if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
              setNodeState(node.id, 'success', text)
              pushLog(node.id, label, 'done', `✓ 检索到 ${results.length} 条结果`)
            } catch (e) {
              setNodeState(node.id, 'error', '', (e as Error).message)
              pushLog(node.id, label, 'error', `✗ 检索失败: ${(e as Error).message}`)
            }
            break
          }

          case 'condition': {
            setNodeState(node.id, 'running')
            const expr = node.data.expression || 'empty'
            pushLog(node.id, label, 'info', `▶ 条件判断: ${expr}`)

            const branch = evaluateCondition(expr, contextText)
            // 找到匹配的下游边
            const outEdges = edgeMap.get(node.id) || []
            const matchedEdge = outEdges.find(e => e.label === branch)
            if (matchedEdge) {
              setNodeState(node.id, 'success', `→ 走分支: ${branch}`)
              pushLog(node.id, label, 'info', `→ 分支: ${branch} → ${matchedEdge.target}`)
            } else {
              // 尝试找任意一条能走的边
              const fallbackEdge = outEdges[0]
              if (fallbackEdge) {
                setNodeState(node.id, 'success', `→ 默认分支`)
                pushLog(node.id, label, 'info', `→ 默认分支 → ${fallbackEdge.target}`)
              } else {
                setNodeState(node.id, 'success', '(无下游)')
                pushLog(node.id, label, 'info', `(无下游节点)`)
              }
            }
            break
          }

          case 'tool': {
            setNodeState(node.id, 'running')
            pushLog(node.id, label, 'info', `▶ 工具调用 (预留扩展)`)
            // 工具调用暂未实现，透传上下文
            setNodeState(node.id, 'success', contextText)
            pushLog(node.id, label, 'info', `⚠ 工具调用尚未实现，跳过`)
            break
          }

          // ──── HTTP 请求节点 ────
          case 'http_request': {
            setNodeState(node.id, 'running')
            const httpConfig = (node.data as any).httpConfig || {}
            const { url = '', method = 'GET', headers = {}, body = '', cache } = httpConfig
            const resolvedUrl = resolveVariables(url, contextText)
            const resolvedBody = resolveVariables(body, contextText)
            pushLog(node.id, label, 'info', `▶ HTTP ${method} ${resolvedUrl || '(空 URL)'}`)

            // 缓存检查
            if (cache?.enabled && cache.ttl > 0) {
              const cacheKey = `wf_http_${method}_${resolvedUrl}`
              try {
                const cached = sessionStorage.getItem(cacheKey)
                if (cached) {
                  const { data, ts } = JSON.parse(cached)
                  if (Date.now() - ts < cache.ttl * 1000) {
                    contextText = JSON.stringify(data)
                    setNodeState(node.id, 'success', contextText)
                    pushLog(node.id, label, 'info', `✓ 命中缓存，跳过请求`)
                    break
                  }
                }
              } catch { /* 缓存解析失败，忽略 */ }
            }

            const timeout = httpConfig.timeout || 10000
            const reqController = new AbortController()
            const timeoutId = setTimeout(() => reqController.abort(), timeout)
            // 串联 runner 级 AbortController
            const onAbort = () => reqController.abort()
            signal.addEventListener('abort', onAbort, { once: true })

            try {
              const fetchOptions: RequestInit = {
                method,
                headers: { ...headers },
                signal: reqController.signal,
              }
              if (method !== 'GET' && method !== 'HEAD') {
                fetchOptions.body = resolvedBody
              }
              const res = await fetch(resolvedUrl, fetchOptions)
              clearTimeout(timeoutId)
              signal.removeEventListener('abort', onAbort)

              if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }

              const contentType = res.headers.get('content-type') || ''
              let data: any
              if (contentType.includes('application/json')) {
                data = await res.json()
              } else {
                data = await res.text()
              }

              if (!res.ok) {
                throw new Error(`HTTP ${res.status}: ${typeof data === 'string' ? data.slice(0, 200) : JSON.stringify(data).slice(0, 200)}`)
              }

              // 写入缓存
              if (cache?.enabled && cache.ttl > 0) {
                const cacheKey = `wf_http_${method}_${resolvedUrl}`
                try {
                  sessionStorage.setItem(cacheKey, JSON.stringify({ data, ts: Date.now() }))
                } catch { /* 缓存写入失败，忽略 */ }
              }

              contextText = JSON.stringify(data)
              setNodeState(node.id, 'success', contextText)
              pushLog(node.id, label, 'done', `✓ HTTP ${res.status} (${JSON.stringify(data).length} 字符)`)
            } catch (e) {
              clearTimeout(timeoutId)
              signal.removeEventListener('abort', onAbort)
              const errMsg = (e as Error).name === 'AbortError'
                ? `请求超时 (${timeout / 1000}s)`
                : (e as Error).message
              setNodeState(node.id, 'error', '', errMsg)
              pushLog(node.id, label, 'error', `✗ ${errMsg}`)
            }
            break
          }

          // ──── 代码执行节点 ────
          case 'code': {
            setNodeState(node.id, 'running')
            const codeConfig = (node.data as any).codeConfig || {}
            const { language = 'javascript', code: codeStr = '', timeout: codeTimeout = 5000, envVars = {} } = codeConfig
            pushLog(node.id, label, 'info', `▶ 执行 ${language} 代码`)

            if (language !== 'javascript') {
              setNodeState(node.id, 'error', '', `不支持的语言: ${language}，仅支持 JavaScript`)
              pushLog(node.id, label, 'error', `✗ 不支持的语言: ${language}`)
              break
            }

            if (!codeStr.trim()) {
              contextText = ''
              setNodeState(node.id, 'success', '')
              pushLog(node.id, label, 'info', `✓ 空代码，跳过`)
              break
            }

            const parsedInput = tryParseJson(contextText)
            const $env = { ...envVars }
            // $ctx 暴露当前工作流的有限上下文
            const $ctx = { nodeId: node.id, nodeName: label }

            if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }

            try {
              const result = await runWithTimeout(() => {
                const fn = new Function('$input', '$env', '$ctx', codeStr)
                return fn(parsedInput, $env, $ctx)
              }, codeTimeout, signal)

              if (signal.aborted) { setNodeState(node.id, 'error', '', '已停止'); pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
              contextText = typeof result === 'string' ? result : JSON.stringify(result)
              setNodeState(node.id, 'success', contextText)
              pushLog(node.id, label, 'done', `✓ 代码执行完成`)
            } catch (e) {
              const errMsg = (e as Error).name === 'TimeoutError'
                ? `代码执行超时 (${codeTimeout / 1000}s)`
                : (e as Error).message
              setNodeState(node.id, 'error', '', errMsg)
              pushLog(node.id, label, 'error', `✗ ${errMsg}`)
            }
            break
          }

          // ──── 循环节点 ────
          case 'loop': {
            setNodeState(node.id, 'running')
            const loopConfig = (node.data as any).loopConfig || {}
            const { mode = 'array' } = loopConfig
            pushLog(node.id, label, 'info', `▶ 循环开始 (模式: ${mode})`)

            const items: any[] = []

            try {
              if (mode === 'array') {
                const arr = tryParseJson(contextText)
                const inputArr: any[] = Array.isArray(arr) ? arr : (arr ? [arr] : [])
                if (inputArr.length === 0) {
                  pushLog(node.id, label, 'info', `→ 空数组，走 empty 分支`)
                  contextText = JSON.stringify({ items: [], total: 0 })
                  setNodeState(node.id, 'success', contextText)
                  break
                }
                const concurrency = loopConfig.concurrency || 'serial'
                const maxConcurrency = loopConfig.maxConcurrency || 5

                if (concurrency === 'parallel') {
                  const chunks: any[][] = []
                  for (let i = 0; i < inputArr.length; i += maxConcurrency) {
                    chunks.push(inputArr.slice(i, i + maxConcurrency))
                  }
                  let idx = 0
                  for (const chunk of chunks) {
                    if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
                    const chunkResults = await Promise.all(
                      chunk.map((item, ci) => {
                        pushLog(node.id, label, 'content', `→ 循环 #${idx + ci + 1}: ${JSON.stringify(item).slice(0, 100)}`)
                        return Promise.resolve({ index: idx + ci, item })
                      }),
                    )
                    items.push(...chunkResults)
                    idx += chunk.length
                  }
                } else {
                  for (let i = 0; i < inputArr.length; i++) {
                    if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
                    pushLog(node.id, label, 'content', `→ 循环 #${i + 1}: ${JSON.stringify(inputArr[i]).slice(0, 100)}`)
                    items.push({ index: i, item: inputArr[i] })
                  }
                }
              } else if (mode === 'count') {
                const start = loopConfig.startValue ?? 1
                const end = loopConfig.endValue ?? 1
                const step = loopConfig.step ?? 1
                const maxIter = Math.min(Math.ceil((end - start + 1) / Math.abs(step || 1)), 10000)
                for (let i = 0; i < maxIter; i++) {
                  if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
                  const val = start + i * step
                  items.push({ index: i, item: val })
                  pushLog(node.id, label, 'content', `→ 循环 #${i + 1}: ${val}`)
                }
              } else if (mode === 'condition') {
                const condExpr = loopConfig.conditionExpr || 'false'
                const maxIter = loopConfig.maxIterations || 1000
                let iter = 0
                while (iter < maxIter) {
                  if (signal.aborted) { pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
                  const condResult = evaluateLoopCondition(condExpr, iter, contextText)
                  if (!condResult) break
                  items.push({ index: iter, item: contextText })
                  pushLog(node.id, label, 'content', `→ 循环 #${iter + 1}`)
                  iter++
                }
              }

              contextText = JSON.stringify({ items, total: items.length })
              if (signal.aborted) { setNodeState(node.id, 'error', contextText, '已停止'); pushLog(node.id, label, 'info', '⏹ 用户手动停止'); break }
              setNodeState(node.id, 'success', contextText)
              pushLog(node.id, label, 'done', `✓ 循环完成，共 ${items.length} 次迭代`)
            } catch (e) {
              setNodeState(node.id, 'error', '', (e as Error).message)
              pushLog(node.id, label, 'error', `✗ 循环异常: ${(e as Error).message}`)
            }
            break
          }

          // ──── 并行节点 ────
          case 'parallel': {
            setNodeState(node.id, 'running')
            const parallelConfig = (node.data as any).parallelConfig || {}
            const branches: Array<{ name: string; nodeIds?: string[] }> = parallelConfig.branches || []
            const waitStrategy = parallelConfig.waitStrategy || 'all'
            const failStrategy = parallelConfig.failStrategy || 'ignore'
            pushLog(node.id, label, 'info', `▶ 并行执行 ${branches.length} 个分支`)

            if (branches.length === 0) {
              contextText = JSON.stringify({ branch_results: {} })
              setNodeState(node.id, 'success', contextText)
              pushLog(node.id, label, 'info', `⚠ 无分支配置，跳过`)
              break
            }

            const branchResults: Record<string, any> = {}
            const errors: Array<{ name: string; error: string }> = []

            const branchPromises = branches.map(async (branch) => {
              try {
                pushLog(node.id, label, 'info', `→ 分支「${branch.name}」开始`)
                let branchCtx = contextText
                if (branch.nodeIds && branch.nodeIds.length > 0) {
                  // 沿分支节点链执行
                  for (const subNodeId of branch.nodeIds) {
                    if (signal.aborted) break
                    const subNode = nodeMap.get(subNodeId)
                    if (!subNode) continue
                    // 递归执行子节点（仅 agent / code / http_request 等叶子类型）
                    const subResult = await runSingleNode(subNode, branchCtx, signal, onChunk, nodeMap, edgeMap)
                    branchCtx = subResult.output
                    if (subResult.error) {
                      throw new Error(subResult.error)
                    }
                  }
                }
                branchResults[branch.name] = branchCtx
                pushLog(node.id, label, 'info', `✓ 分支「${branch.name}」完成`)
                return { name: branch.name, output: branchCtx }
              } catch (e) {
                const errMsg = (e as Error).message
                errors.push({ name: branch.name, error: errMsg })
                pushLog(node.id, label, 'error', `✗ 分支「${branch.name}」失败: ${errMsg}`)
                return { name: branch.name, output: null, error: errMsg }
              }
            })

            if (waitStrategy === 'any') {
              const first = await Promise.race(branchPromises)
              contextText = JSON.stringify({ branch_results: { [first.name]: first.output } })
              pushLog(node.id, label, 'info', `→ 任一完成策略，首个分支「${first.name}」完成`)
            } else if (waitStrategy === 'first_n') {
              const n = parallelConfig.firstN ?? 1
              const results: any[] = []
              // 包装 Promise 以追踪完成顺序
              const indexed = branchPromises.map((p, i) => p.then(r => ({ ...r, _idx: i })))
              for (let completed = 0; completed < Math.min(n, indexed.length); completed++) {
                const r = await Promise.race(
                  indexed.filter((_, i) => !results.some(x => x._idx === i)),
                )
                results.push(r)
                branchResults[r.name] = r.output
              }
              contextText = JSON.stringify({ branch_results: branchResults })
            } else {
              // all
              const allResults = await Promise.all(branchPromises)
              for (const r of allResults) {
                branchResults[r.name] = r.output
              }
              contextText = JSON.stringify({ branch_results: branchResults })
            }

            // 失败策略
            if (errors.length > 0) {
              if (failStrategy === 'any_abort') {
                setNodeState(node.id, 'error', contextText, errors[0].error)
                pushLog(node.id, label, 'error', `✗ 任一失败中止: ${errors[0].error}`)
                break
              } else if (failStrategy === 'all_abort' && errors.length === branches.length) {
                setNodeState(node.id, 'error', contextText, `所有 ${branches.length} 个分支均失败`)
                pushLog(node.id, label, 'error', `✗ 所有分支均失败`)
                break
              }
              // ignore: 记录但继续
              pushLog(node.id, label, 'info', `⚠ ${errors.length}/${branches.length} 个分支失败，已忽略`)
            }

            setNodeState(node.id, 'success', contextText)
            pushLog(node.id, label, 'done', `✓ 并行执行完成`)
            break
          }

          // ──── Webhook 回调节点 ────
          case 'webhook': {
            setNodeState(node.id, 'running')
            const webhookConfig = (node.data as any).webhookConfig || {}
            const webhookTimeout = webhookConfig.timeout || 300000 // 默认 5 分钟
            const webhookId = `${node.id}_${Date.now()}`
            pushLog(node.id, label, 'info', `▶ 等待 Webhook 回调...`)

            // 生成 webhook URL（实际应注册到 IPC 通道，此处用 sessionStorage 模拟）
            const pendingKey = `wf_webhook_${node.id}`
            sessionStorage.setItem(pendingKey, JSON.stringify({ status: 'pending', timestamp: Date.now() }))

            try {
              // 等待回调数据（轮询 sessionStorage，最多等待 webhookTimeout）
              const callbackData = await waitForWebhook(pendingKey, webhookTimeout, signal)
              contextText = typeof callbackData === 'string' ? callbackData : JSON.stringify(callbackData)
              setNodeState(node.id, 'success', contextText)
              pushLog(node.id, label, 'done', `✓ Webhook 回调已接收`)
            } catch (e: any) {
              sessionStorage.removeItem(pendingKey)
              if (e.name === 'TimeoutError') {
                setNodeState(node.id, 'error', '', `Webhook 超时 (${webhookTimeout / 1000}s)`)
                pushLog(node.id, label, 'error', `✗ Webhook 超时`)
              } else if (e.name === 'AbortError') {
                setNodeState(node.id, 'error', '', '已停止')
                pushLog(node.id, label, 'info', `⏹ 已停止`)
              } else {
                setNodeState(node.id, 'error', '', e.message)
                pushLog(node.id, label, 'error', `✗ ${e.message}`)
              }
            }
            break
          }

          case 'output': {
            setNodeState(node.id, 'running')
            outputText.value = contextText
            setNodeState(node.id, 'success', contextText)
            pushLog(node.id, label, 'done', `✓ 输出完成 (${contextText.length} 字符)`)
            break
          }
        }
        // 节点处理完毕（含 error/continue），记录输出值并递增进度
        nodeOutputs.value = { ...nodeOutputs.value, [node.id]: contextText }
        completedNodes.value++
      }

      pushLog('__system__', '系统', 'done', '═══ 工作流执行完毕 ═══')
    } catch (e) {
      pushLog('__system__', '系统', 'error', `致命错误: ${(e as Error).message}`)
    } finally {
      running.value = false
      abortController.value = null
      currentNodeId.value = null
    }
  }

  /** 停止运行 — 仅发送 abort 信号，不清除 running 状态（由 run() finally 统一处理） */
  function stop() {
    abortController.value?.abort()
    pushLog('__system__', '系统', 'info', '⏹ 用户停止了运行')
  }

  return {
    running,
    nodeStates,
    nodeExecutionStatuses,
    nodeErrors,
    nodeOutputs,
    currentNodeId,
    logs,
    outputText,
    totalNodes,
    completedNodes,
    interactiveMode,
    pendingInput,
    submitInput,
    cancelInput,
    run,
    stop,
    reset,
    runNodeWithStatus,
  }
}

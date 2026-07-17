/**
 * 工作流（多 Agent 编排）类型定义。
 *
 * 与 ReactFlow / Vue Flow 的节点-边模型对齐：
 * - WorkflowNode 对应画布上的一个节点
 * - WorkflowEdge 对应节点之间的连线
 * - type 决定节点的渲染与执行语义
 */

/** 节点类型（对应需求中的 7 类节点）。 */
export type WorkflowNodeType =
  | 'input'        // 开始 / 输入
  | 'agent'        // 智能体（引用已有 Agent）
  | 'knowledge'    // 知识库检索
  | 'tool'         // 工具 / 函数调用
  | 'condition'    // 条件分支
  | 'output'       // 结束 / 输出
  | 'http_request' // HTTP 请求
  | 'loop'         // 循环遍历
  | 'code'         // 代码执行
  | 'parallel'     // 并行分支
  | 'webhook'      // Webhook 触发

/** condition 节点的单个分支定义 */
export interface ConditionBranch {
  /** 分支名称（可编辑，如 "匹配客服场景"） */
  name: string
  /** 判断表达式，形如 `contains:关键词` / `equals:文本` / `empty` */
  expression: string
  /** 优先级，数字越小越优先；默认分支用 Number.MAX_SAFE_INTEGER */
  priority: number
}

/** http_request 节点的响应缓存配置 */
export interface HttpCache {
  enabled: boolean
  /** 缓存有效期（秒），默认 300 */
  ttl: number
}

/** loop 节点的循环配置 */
export interface LoopConfig {
  /** 循环类型 */
  type: 'array' | 'condition' | 'count'
  /** 遍历数组模式：数组来源表达式（如 {{node_id.output}}） */
  arraySource?: string
  /** 最大迭代次数，默认 100，防止死循环 */
  maxIterations: number
  /** 条件循环模式：循环条件表达式（如 {{count}} < 10） */
  condition?: string
  /** 计数循环模式：起始值 */
  startValue?: number
  /** 计数循环模式：结束值 */
  endValue?: number
  /** 计数循环模式：步长 */
  step?: number
  /** 并发模式 */
  concurrency?: 'serial' | 'parallel'
  /** 并行模式时的并发上限，默认 5 */
  maxConcurrency?: number
}

/** code 节点的代码执行配置 */
export interface CodeConfig {
  /** 脚本语言 */
  language: 'javascript' | 'python'
  /** 代码内容 */
  code: string
  /** 超时时间（秒），默认 10 */
  timeout: number
  /** 环境变量键值对 */
  envVars?: Record<string, string>
}

/** parallel 节点的并行分支定义 */
export interface ParallelBranch {
  /** 分支名称 */
  name: string
  /** 超时时间（秒），默认 30 */
  timeout: number
}

/** parallel 节点的并行分支配置 */
export interface ParallelConfig {
  /** 分支列表 */
  branches: ParallelBranch[]
  /** 等待策略 */
  waitStrategy: 'all' | 'any' | 'first_n'
  /** 前 N 个完成（waitStrategy='first_n' 时） */
  firstN?: number
  /** 失败策略 */
  failStrategy: 'ignore' | 'any_abort' | 'all_abort'
}

/** webhook 节点的 Webhook 触发配置 */
export interface WebhookConfig {
  /** 自定义 URL，不填则自动生成 */
  url?: string
  /** HTTP 方法 */
  method: 'POST' | 'GET'
  /** 验证方式 */
  authType: 'none' | 'signature' | 'basic'
  /** 签名密钥（authType='signature' 时） */
  signatureKey?: string
  /** Basic Auth 用户名 */
  basicUser?: string
  /** Basic Auth 密码 */
  basicPass?: string
  /** 超时时间（分钟），默认 30 */
  timeout: number
  /** 超时后行为 */
  timeoutAction: 'timeout_port' | 'abort' | 'retry'
  /** 响应模板 JSON 字符串 */
  responseTemplate: string
}

/** 所有节点的通用高级配置 */
export interface NodeAdvancedConfig {
  /** 脚本模式 */
  scriptMode?: {
    enabled: boolean
    language: 'javascript' | 'python'
    code: string
  }
  /** 执行前置条件 */
  precondition?: {
    expression: string
    onFail: 'skip' | 'abort'
    addSkipPort: boolean
  }
  /** 结果缓存 */
  cache?: {
    enabled: boolean
    /** 缓存有效期（秒），默认 300 */
    ttl: number
  }
}

/** 各节点类型的配置数据（挂在 node.data 上）。 */
export interface WorkflowNodeData {
  /** 节点领域类型（与 WorkflowNode.type 一致，运行时冗余存储便于节点组件读取） */
  kind?: WorkflowNodeType
  /** 节点显示名称（系统默认值，如"智能体节点"） */
  label: string
  /** 用户自定义显示名称，优先于 label 展示在画布上 */
  displayName?: string
  /** 一句话描述（画布卡片副标题 / hover tooltip） */
  description?: string

  /** agent 节点：引用的智能体 ID */
  agentId?: string
  /** agent 节点：模型 ID（持久化在 graph JSON 中，避免依赖外部 store） */
  model?: string
  /** agent 节点：系统提示词（持久化在 graph JSON 中） */
  systemPrompt?: string
  /** agent 节点：温度参数（持久化在 graph JSON 中） */
  temperature?: number
  /** agent 节点：最大 Token 数（持久化在 graph JSON 中） */
  maxTokens?: number
  /** knowledge 节点：引用的知识库 ID 列表 */
  knowledgeBaseIds?: string[]
  /** knowledge 节点：Top-K 检索数量 */
  topK?: number
  /** condition 节点：判断表达式（单条件兼容旧数据），形如 `contains:关键词` / `equals:文本` / `empty` */
  expression?: string
  /** condition 节点：多分支定义（新）；若存在则优先于 expression */
  branches?: ConditionBranch[]
  /** input / output 节点：变量名 */
  variableName?: string
  /** input 节点：运行时的输入文本（仅运行时使用，不持久化） */
  inputText?: string

  /** http_request 节点：请求 URL */
  url?: string
  /** http_request 节点：请求方法 */
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  /** http_request 节点：自定义请求头 */
  headers?: Record<string, string>
  /** http_request 节点：请求体 */
  body?: string
  /** http_request 节点：响应缓存配置（旧，优先用 advanced.cache） */
  cache?: HttpCache

  /** loop 节点：循环配置 */
  loopConfig?: LoopConfig
  /** code 节点：代码执行配置 */
  codeConfig?: CodeConfig
  /** parallel 节点：并行分支配置 */
  parallelConfig?: ParallelConfig
  /** webhook 节点：Webhook 触发配置 */
  webhookConfig?: WebhookConfig

  /** 所有节点的通用高级配置 */
  advanced?: NodeAdvancedConfig
}

export interface WorkflowNode {
  id: string
  type: WorkflowNodeType
  position: { x: number; y: number }
  data: WorkflowNodeData
}

export interface WorkflowEdge {
  id: string
  source: string
  target: string
  sourceHandle?: string | null
  targetHandle?: string | null
  label?: string
}

export interface WorkflowGraph {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
}

export interface Workflow {
  id: string
  agentId: string
  name: string
  graph: WorkflowGraph
  createdAt: string
  updatedAt: string
}

/** 节点运行态（仅运行时使用）。 */
export type WorkflowRunStatus = 'idle' | 'running' | 'success' | 'error' | 'skipped'

/** 节点执行状态（画布可视化用，注意：pending 替换了 idle 用于初始状态）。 */
export type NodeExecutionStatus = 'pending' | 'running' | 'success' | 'error' | 'skipped'

export interface WorkflowNodeRunState {
  status: WorkflowRunStatus
  output: string
  error?: string
}

/** 工作流运行时状态（暴露给画布组件）。 */
export interface WorkflowRunSnapshot {
  nodeStates: Record<string, NodeExecutionStatus>
  nodeErrors: Record<string, string>
  currentNodeId: string | null
}

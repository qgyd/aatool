<script setup lang="ts">
/**
 * WorkflowCanvas — 工作流可视化编排画布。
 *
 * 功能：
 * - Vue Flow 画布（网格背景、缩放控制、小地图）
 * - 左侧工具条：点击添加 6 类节点
 * - 双击节点 → 右侧配置抽屉（拖动节点不再弹窗）
 * - 从节点底部圆点拖拽到另一节点顶部圆点 → 自动连线（带箭头）
 * - 底部工具栏：保存 / 运行 / 清空
 * - 运行时展示运行面板（日志 + 流式输出）
 *
 * 关键架构：
 * - 采用 Vue Flow 官方推荐的「:nodes / :edges + @connect」模式，
 *   不再用 computed 双向绑定（否则会把渲染 type 与领域 type 混在一起导致连线/运行失效）。
 * - 画布内的 nodes/edges 由 Vue Flow 直接管理；编辑动作后 syncToStore() 回写 store。
 */
import { ref, computed, watch, onMounted, onUnmounted, markRaw, provide, nextTick } from 'vue'
import { VueFlow, useVueFlow, MarkerType } from '@vue-flow/core'
import type { Connection, Node, Edge } from '@vue-flow/core'
import { Background } from '@vue-flow/background'
import { Controls } from '@vue-flow/controls'
import { MiniMap } from '@vue-flow/minimap'

// ════════════════════════════════════════
// ⚠️ 必须导入 Vue Flow 基础样式！
// 没有这些 CSS，Handle / 边 / 箭头 全部不可见。
// ════════════════════════════════════════
import '@vue-flow/core/dist/style.css'
import '@vue-flow/core/dist/theme-default.css'
import '@vue-flow/controls/dist/style.css'
import '@vue-flow/minimap/dist/style.css'

import type { WorkflowNode as WorkflowNodeT, WorkflowEdge as WorkflowEdgeT, WorkflowNodeType, WorkflowNodeData } from '@/types/workflow'
import { useWorkflowStore } from '@/stores/useWorkflowStore'
import { useWorkflowRunner } from '@/composables/useWorkflowRunner'
import { useAgentStore } from '@/stores/useAgentStore'
import { useModelLibrary } from '@/composables/useModelLibrary'
import AppDrawer from '@common/AppDrawer.vue'
import WorkflowNode from './WorkflowNode.vue'
import WorkflowEdge from './WorkflowEdge.vue'
import WorkflowNodeConfigDrawer from './WorkflowNodeConfigDrawer.vue'
import WorkflowRunPanel from './WorkflowRunPanel.vue'
import WorkflowExecutionPanel from './WorkflowExecutionPanel.vue'
import WorkflowChatSidebar from './WorkflowChatSidebar.vue'
import type { ChatMessage } from './WorkflowChatSidebar.vue'

const props = defineProps<{
  agentId: string
}>()

const emit = defineEmits<{
  saved: [name: string]
}>()

const store = useWorkflowStore()
const agentStore = useAgentStore()
const { labelOf } = useModelLibrary()
const runner = useWorkflowRunner()

// ──── Vue Flow 实例 ──────────────────────────────────────
const { addEdges, addNodes, removeNodes, removeEdges: vfRemoveEdges, setNodes, setEdges, onConnect, getNodes, getEdges, getSelectedNodes, getSelectedEdges, addSelectedNodes, fitView, zoomIn, zoomOut } = useVueFlow()

// 注册自定义节点类型（必须用 markRaw 避免代理问题）
useVueFlow().nodeTypes.value = {
  workflowNode: markRaw(WorkflowNode),
}

// 自定义边类型（通过 prop 传给 VueFlow，不在 useVueFlow 上赋值）
const edgeTypes = { smoothstep: markRaw(WorkflowEdge) }

// 边统一样式（带箭头）
const EDGE_STYLE = { stroke: '#94a3b8', strokeWidth: 2 }
const EDGE_MARKER = { type: MarkerType.ArrowClosed, width: 18, height: 18, color: '#94a3b8' }

// ──── 面板折叠 / 全屏 / 滚轮行为 ─────────────────────────
const panelCollapsed = ref(false)
const canvasRef = ref<HTMLElement>()

function toggleFullscreen() {
  const el = canvasRef.value
  if (!el) return
  if (document.fullscreenElement) {
    document.exitFullscreen()
  } else {
    el.requestFullscreen()
  }
}

/** Ctrl/Cmd + 滚轮 → 缩放；普通滚轮 → 平移（由 VueFlow pan-on-scroll 处理） */
function onFlowWheel(e: WheelEvent) {
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault()
    e.stopPropagation()
    if (e.deltaY > 0) {
      zoomOut({ duration: 80 })
    } else {
      zoomIn({ duration: 80 })
    }
  }
}

// ──── Undo/Redo 命令历史栈 ──────────────────────────────────
interface HistorySnapshot {
  nodes: Array<{ id: string; position: { x: number; y: number }; data: any; type: string }>
  edges: Array<{ id: string; source: string; target: string; sourceHandle?: string; targetHandle?: string }>
}

const undoStack = ref<HistorySnapshot[]>([])
const redoStack = ref<HistorySnapshot[]>([])
const MAX_HISTORY = 50
const isUndoRedoing = ref(false)

function captureSnapshot(): HistorySnapshot {
  return {
    nodes: getNodes.value.map(n => ({
      id: n.id,
      type: n.type || 'workflowNode',
      position: { x: n.position.x, y: n.position.y },
      data: { ...n.data },
    })),
    edges: edges.value.map(e => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? undefined,
      targetHandle: e.targetHandle ?? undefined,
    })),
  }
}

function pushSnapshot() {
  if (isUndoRedoing.value) return
  undoStack.value.push(captureSnapshot())
  redoStack.value = []
  if (undoStack.value.length > MAX_HISTORY) undoStack.value.shift()
}

function applySnapshot(snapshot: HistorySnapshot) {
  isUndoRedoing.value = true
  // 替换所有节点
  const existingIds = getNodes.value.map(n => n.id)
  if (existingIds.length > 0) removeNodes(existingIds)
  nextTick(() => {
    addNodes(snapshot.nodes.map(n => ({
      id: n.id,
      type: n.type,
      position: n.position,
      data: n.data,
    })))
    edges.value = snapshot.edges.map(e => ({
      id: e.id,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      type: 'smoothstep',
      style: EDGE_STYLE,
      markerEnd: EDGE_MARKER,
    }))
    nextTick(() => { isUndoRedoing.value = false })
  })
}

function undo() {
  if (undoStack.value.length === 0) return
  isUndoRedoing.value = true
  redoStack.value.push(captureSnapshot())
  const snapshot = undoStack.value.pop()!
  applySnapshot(snapshot)
}

function redo() {
  if (redoStack.value.length === 0) return
  isUndoRedoing.value = true
  undoStack.value.push(captureSnapshot())
  const snapshot = redoStack.value.pop()!
  applySnapshot(snapshot)
}

// ──── 画布内的边（由 Vue Flow 直接管理） ─────────────────────
// 节点完全通过 addNodes / removeNodes / getNodes 管理，不再维护独立 ref 快照
const edges = ref<Edge[]>([])

/** 当前选中的边 ID 集合（供键盘删除等操作使用） */
const selectedEdgeIds = ref<string[]>([])
watch(getSelectedEdges, (edges) => {
  selectedEdgeIds.value = (edges || []).map(edge => edge.id)
})

/** 连线默认样式（灰色、无动画） */
const defaultEdgeOptions = {
  style: { stroke: '#94A3B8', strokeWidth: 1.5 },
  animated: false,
}

/** 带执行状态变色的边：根据 target 节点的 nodeExecutionStatuses 决定颜色和动画 */
const executionEdges = computed(() => {
  // 防守：先取 currentEdges，确保不为 undefined/null
  const currentEdges = getEdges.value
  if (!currentEdges || currentEdges.length === 0) return currentEdges || []

  // 兜底样式：Vue Flow 内部 edge 可能丢失 type/style/markerEnd，必须补全否则不渲染
  const withBase = (edge: any) => ({
    type: 'smoothstep',
    style: EDGE_STYLE,
    markerEnd: EDGE_MARKER,
    ...edge,
  })

  // 防守：runner 或 nodeExecutionStatuses 不存在 → 返回带基础样式的原始 edges
  const statuses = runner?.nodeExecutionStatuses?.value
  if (!statuses || Object.keys(statuses).length === 0) {
    return currentEdges.map(withBase)
  }

  return currentEdges.map(edge => {
    const targetStatus = statuses[edge.target]
    if (!targetStatus || targetStatus === 'pending' || targetStatus === 'skipped') {
      return withBase(edge)
    }

    let style: Record<string, any> = {}
    let className: string | undefined

    if (targetStatus === 'running') {
      style = { stroke: '#7C3AED', strokeWidth: 2, strokeDasharray: '8 4' }
      className = 'edge--running'
    } else if (targetStatus === 'success') {
      style = { stroke: '#10B981', strokeWidth: 2 }
    } else if (targetStatus === 'error') {
      style = { stroke: '#EF4444', strokeWidth: 2 }
    }

    return {
      ...withBase(edge),
      style: { ...EDGE_STYLE, ...style },
      ...(className ? { class: className } : {}),
    }
  })
})

/** 从 store 载入到画布（新建 / 切换工作流时调用） */
function loadFromStore() {
  // 清空现有节点
  const existingIds = getNodes.value.map(n => n.id)
  if (existingIds.length > 0) removeNodes(existingIds)

  addNodes(store.nodes.map(n => ({
    id: n.id,
    type: 'workflowNode',
    position: { x: n.position.x, y: n.position.y },
    data: { kind: n.type, runStatus: 'idle', ...n.data } as WorkflowNodeData & { runStatus?: string },
  })))
  const loadedEdges: Edge[] = store.edges.map(e => ({
    id: e.id || `e-${e.source}-${e.target}`,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? null,
    targetHandle: e.targetHandle ?? null,
    label: e.label ?? undefined,
    type: 'smoothstep',
    style: EDGE_STYLE,
    markerEnd: EDGE_MARKER,
  }))
  edges.value = loadedEdges
  setEdges(loadedEdges)
  // 加载完成后居中视图
  nextTick(() => fitView({ padding: 0.2, duration: 300 }))
}

onMounted(() => {
  loadFromStore()
  // 确保智能体列表已加载（供节点配置抽屉的"关联智能体"下拉使用）
  if (agentStore.list.length === 0) {
    agentStore.fetchList().catch(() => { /* IPC 不可用时的降级 */ })
  }
  document.addEventListener('keydown', handleKeydown)
  // capture 阶段拦截 Ctrl/⌘ + 滚轮 → 缩放，阻止 VueFlow 接管为平移
  canvasRef.value?.addEventListener('wheel', onFlowWheel, { passive: false, capture: true })
})
onUnmounted(() => {
  document.removeEventListener('keydown', handleKeydown)
  canvasRef.value?.removeEventListener('wheel', onFlowWheel, { capture: true })
})
// 切换当前工作流时重新载入
watch(() => store.current?.id, () => loadFromStore())

/** 回写 store（保持与画布一致，供保存 / 运行使用）
 *  关键：读取 Vue Flow 内部实时坐标（已含拖拽后的位置），
 *  而不是已过期的 nodes.value 快照，避免保存后布局丢失 / 回弹。 */
function readLiveNodes() {
  return getNodes.value.map(n => ({
    id: n.id,
    type: (n.data.kind || 'agent') as WorkflowNodeType,
    position: { x: n.position.x, y: n.position.y },
    data: stripRuntime(n.data),
  }))
}

function readLiveEdges() {
  const liveById = new Map(getEdges.value.map(e => [e.id, e]))
  return edges.value.map(e => {
    const live = liveById.get(e.id)
    return {
      id: (live?.id as string) || e.id || `e-${e.source}-${e.target}`,
      source: e.source,
      target: e.target,
      sourceHandle: e.sourceHandle ?? null,
      targetHandle: e.targetHandle ?? null,
      label: (e.label as string) ?? undefined,
    }
  })
}

function syncToStore() {
  store.nodes = readLiveNodes()
  store.edges = readLiveEdges()
}

/** 去除运行时字段（runStatus），这些不持久化 */
function stripRuntime(d: Record<string, any>): WorkflowNodeData {
  const { runStatus, ...rest } = d
  return rest as WorkflowNodeData
}

// ──── 连线：@connect 自动添加带箭头的边 ────────────────────
onConnect((connection: Connection) => {
  const newEdge = {
    ...connection,
    id: `e-${connection.source}-${connection.target}-${Date.now()}`,
    type: 'smoothstep',
    style: EDGE_STYLE,
    markerEnd: EDGE_MARKER,
  }
  addEdges([newEdge])
  edges.value = [...edges.value, newEdge]
  syncToStore()
  pushSnapshot()
})

function onEdgeUpdate() {
  syncToStore()
  pushSnapshot()
}

// ──── 工具条：添加节点 ─────────────────────────────────────
const nodeTypes: Array<{ type: WorkflowNodeType; label: string; icon: string; color: string; desc: string; group: string }> = [
  { type: 'input',        label: '开始/输入',   icon: '\u25B6', color: '#6366f1', desc: '接收外部输入',     group: 'basic' },
  { type: 'output',       label: '结束/输出',   icon: '\u25A0', color: '#10b981', desc: '输出最终结果',     group: 'basic' },
  { type: 'agent',        label: '智能体',       icon: '\u25C6', color: '#8b5cf6', desc: '调用智能体处理',   group: 'basic' },
  { type: 'knowledge',    label: '知识库检索',   icon: '\u25C8', color: '#0ea5e9', desc: '检索知识库内容',   group: 'data' },
  { type: 'condition',    label: '条件分支',     icon: '\u25C7', color: '#f97316', desc: '按条件分流决策',   group: 'data' },
  { type: 'tool',         label: '工具调用',     icon: '\u2699', color: '#f59e0b', desc: '执行外部工具/API', group: 'integration' },
  { type: 'http_request', label: 'HTTP 请求',    icon: '\u21C4', color: '#06b6d4', desc: '发送 HTTP 请求',   group: 'integration' },
  { type: 'loop',         label: '循环遍历',     icon: '\u27F3', color: '#f59e0b', desc: '遍历数组/条件/计数循环', group: 'flow' },
  { type: 'parallel',     label: '并行分支',     icon: '\u21C9', color: '#8b5cf6', desc: '多分支并行执行',          group: 'flow' },
  { type: 'code',         label: '代码执行',     icon: '{ }',  color: '#10b981', desc: 'Python/JS 脚本执行', group: 'logic' },
  { type: 'webhook',      label: 'Webhook',      icon: '\u2693', color: '#3b82f6', desc: 'Webhook 触发流程',       group: 'trigger' },
]

// ──── 面板分组（可折叠） ───────────────────────────────────
const panelGroups: Array<{ key: string; label: string; expanded: ReturnType<typeof ref<boolean>> }> = [
  { key: 'basic',       label: '基础节点',   expanded: ref(true) },
  { key: 'data',        label: '数据处理',   expanded: ref(true) },
  { key: 'flow',        label: '流程控制',   expanded: ref(true) },
  { key: 'integration', label: '工具集成',   expanded: ref(true) },
  { key: 'logic',       label: '逻辑处理',   expanded: ref(true) },
  { key: 'trigger',     label: '触发器',     expanded: ref(true) },
]

// ──── 拖拽添加节点 ──────────────────────────────────────
function onDragStart(event: DragEvent, type: WorkflowNodeType) {
  if (event.dataTransfer) {
    event.dataTransfer.setData('application/workflow-node-type', type)
    event.dataTransfer.effectAllowed = 'move'
  }
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  const type = event.dataTransfer?.getData('application/workflow-node-type') as WorkflowNodeType | ''
  if (!type) return
  const el = document.querySelector('.workflow-canvas__flow-wrap') as HTMLElement | null
  if (!el) return
  const rect = el.getBoundingClientRect()
  const vp = useVueFlow().getViewport()
  const canvasX = (event.clientX - rect.left - vp.x) / vp.zoom - 110
  const canvasY = (event.clientY - rect.top - vp.y) / vp.zoom - 30
  const id = generateNodeId()
  const defaults: Record<WorkflowNodeType, Partial<WorkflowNodeData>> = {
    input:        { label: '开始', variableName: 'user_input' },
    agent:        { label: '智能体节点' },
    knowledge:    { label: '知识库检索', topK: 5 },
    tool:         { label: '工具调用' },
    condition:    { label: '条件分支', expression: 'contains:' },
    output:       { label: '输出结果' },
    http_request: { label: 'HTTP 请求', method: 'GET' },
    loop:         { label: '循环遍历', loopConfig: { type: 'array', maxIterations: 100 } },
    code:         { label: '代码执行', codeConfig: { language: 'javascript', code: '', timeout: 10 } },
    parallel:     { label: '并行分支', parallelConfig: { branches: [{ name: '分支A', timeout: 30 }, { name: '分支B', timeout: 30 }], waitStrategy: 'all', failStrategy: 'ignore' } },
    webhook:      { label: 'Webhook', webhookConfig: { method: 'POST', authType: 'none', timeout: 30, timeoutAction: 'timeout_port', responseTemplate: '{\n  "code": 0,\n  "message": "ok"\n}' } },
  }
  addNodes([{
    id,
    type: 'workflowNode',
    position: { x: canvasX, y: canvasY },
    data: {
      kind: type,
      runStatus: 'idle',
      label: defaults[type]?.label || `${type}`,
      ...(defaults[type] || {}),
    } as WorkflowNodeData & { runStatus?: string },
  }])
  syncToStore()
  pushSnapshot()
}

let nodeIdCounter = 0
function generateNodeId() {
  return `node_${Date.now()}_${++nodeIdCounter}`
}

function addNode(type: WorkflowNodeType) {
  const id = generateNodeId()
  const defaults: Record<WorkflowNodeType, Partial<WorkflowNodeData>> = {
    input:        { label: '开始', variableName: 'user_input' },
    agent:        { label: '智能体节点' },
    knowledge:    { label: '知识库检索', topK: 5 },
    tool:         { label: '工具调用' },
    condition:    { label: '条件分支', expression: 'contains:' },
    output:       { label: '输出结果' },
    http_request: { label: 'HTTP 请求', method: 'GET' },
    loop:         { label: '循环遍历', loopConfig: { type: 'array', maxIterations: 100 } },
    code:         { label: '代码执行', codeConfig: { language: 'javascript', code: '', timeout: 10 } },
    parallel:     { label: '并行分支', parallelConfig: { branches: [{ name: '分支A', timeout: 30 }, { name: '分支B', timeout: 30 }], waitStrategy: 'all', failStrategy: 'ignore' } },
    webhook:      { label: 'Webhook', webhookConfig: { method: 'POST', authType: 'none', timeout: 30, timeoutAction: 'timeout_port', responseTemplate: '{\n  "code": 0,\n  "message": "ok"\n}' } },
  }

  // ═══ 关键修复：把新节点放在「最右侧节点」的右侧并轻微错位，
  //    跟随已有布局自然延伸，绝不与已排好的卡片重叠。
  const live = getNodes.value
  let nextPos: { x: number; y: number }
  if (live.length === 0) {
    nextPos = { x: 320, y: 200 }
  } else {
    let maxX = -Infinity
    let minY = Infinity
    for (const n of live) {
      const w = (n.dimensions?.width as number) ?? 220
      maxX = Math.max(maxX, n.position.x + w)
      minY = Math.min(minY, n.position.y)
    }
    // 右侧留 60px 间隙，纵向按已有节点数量轻微错位避免完全对齐
    nextPos = { x: maxX + 60, y: minY + (live.length % 4) * 36 }
  }

  addNodes([{
    id,
    type: 'workflowNode',
    position: nextPos,
    data: {
      kind: type,
      runStatus: 'idle',
      label: defaults[type]?.label || `${type}`,
      ...(defaults[type] || {}),
    } as WorkflowNodeData & { runStatus?: string },
  }])
  syncToStore()
  pushSnapshot()

  // 画布为空时 fitView 居中；已有节点时仅平移到新节点（保持当前 zoom）
  nextTick(() => {
    const liveNodes = getNodes.value
    if (liveNodes.length <= 1) {
      fitView({ padding: 0.2, duration: 300 })
      return
    }
    const { getViewport, setCenter } = useVueFlow()
    const vp = getViewport()
    const el = document.querySelector('.workflow-canvas__flow-wrap') as HTMLElement | null
    if (!el) return
    const cw = el.clientWidth
    const ch = el.clientHeight
    const sx = nextPos.x * vp.zoom + vp.x
    const sy = nextPos.y * vp.zoom + vp.y
    const margin = 0.1
    const inView =
      sx > cw * margin && sx < cw * (1 - margin) &&
      sy > ch * margin && sy < ch * (1 - margin)
    if (!inView) {
      setCenter(nextPos.x + 110, nextPos.y + 60, { zoom: vp.zoom, duration: 400 })
    }
  })
}

// ──── 双击节点 → 配置抽屉（拖动不再弹窗） ──────────────────
const selectedNodeId = ref<string | null>(null)
const configDrawerVisible = ref(false)

function openNodeConfig(node: Node) {
  selectedNodeId.value = node.id
  configDrawerVisible.value = true
}

function closeConfig() {
  configDrawerVisible.value = false
  selectedNodeId.value = null
}

/** 传给配置抽屉的节点对象（顶层 type 还原为领域类型，便于抽屉判断） */
const selectedNode = computed(() => {
  if (!selectedNodeId.value) return null
  const n = getNodes.value.find(x => x.id === selectedNodeId.value)
  if (!n) return null
  return { ...n, type: n.data.kind } as unknown as WorkflowNodeT
})

function handleNodeConfigUpdate(nodeId: string, data: Partial<WorkflowNodeData>) {
  const node = getNodes.value.find(n => n.id === nodeId)
  if (node) Object.assign(node.data, data)
  syncToStore()
}

function handleDeleteNode(nodeId: string) {
  removeNodes([nodeId])
  edges.value = edges.value.filter(e => e.source !== nodeId && e.target !== nodeId)
  closeConfig()
  syncToStore()
  pushSnapshot()
}

/** 删除当前选中的所有边 */
function deleteSelectedEdges() {
  const selected = getSelectedEdges.value
  if (!selected || selected.length === 0) return

  const idsToRemove = selected.map(e => e.id)

  // 从 Vue Flow 内部状态删除
  if (vfRemoveEdges) {
    vfRemoveEdges(idsToRemove)
  } else {
    // 降级：用 setEdges 过滤
    setEdges(getEdges.value.filter(e => !idsToRemove.includes(e.id)))
  }

  // 同步本地 ref
  edges.value = edges.value.filter(e => !idsToRemove.includes(e.id))

  syncToStore()
  pushSnapshot()
}

/** 自定义 Edge 组件发出的删除事件（点击线上的 × 按钮） */
function onEdgeRemove(id: string) {
  if (vfRemoveEdges) {
    vfRemoveEdges([id])
  }
  edges.value = edges.value.filter(e => e.id !== id)
  syncToStore()
  pushSnapshot()
}
provide('deleteEdge', onEdgeRemove)

// 把编辑 / 删除能力注入到节点卡片（供卡片上的按钮调用）
provide('wfNodeActions', {
  edit: (id: string) => {
    const n = getNodes.value.find(x => x.id === id)
    if (n) openNodeConfig(n)
  },
  remove: (id: string) => handleDeleteNode(id),
})

// 把查看输出值能力注入到节点卡片
provide('wfViewOutput', (nodeId: string) => {
  selectedOutputNodeId.value = nodeId
})

// ──── 运行时：把节点状态映射到画布节点（显示高亮） ──────────
// 监听 nodeExecutionStatuses（ref，每次 setNodeState 都生成新对象）和 nodeErrors，
// 通过创建新的 data 对象强制 Vue Flow 重渲染节点卡片。
watch(
  () => [runner.nodeExecutionStatuses.value, runner.nodeErrors.value],
  () => {
    const statuses = runner.nodeExecutionStatuses.value
    const errors = runner.nodeErrors.value
    for (const n of getNodes.value) {
      const s = statuses[n.id]
      const err = errors[n.id]
      // 创建新 data 对象以触发 Vue Flow 响应式更新
      n.data = {
        ...n.data,
        runStatus: s || 'idle',
        errorMessage: err || undefined,
      }
    }
  },
  { deep: true, immediate: true },
)

// ──── 运行相关 ─────────────────────────────────────────────
const showRunPanel = ref(false)
const showExecutionPanel = ref(false)
const inputDialogValue = ref('')

// ──── 聊天式测试侧边栏 ─────────────────────────────────────
const showChatSidebar = ref(false)
const chatMessages = ref<ChatMessage[]>([])
const chatLoading = ref(false)
const chatStopped = ref(false)

/** 查看节点输出值 */
const selectedOutputNodeId = ref<string | null>(null)
const selectedNodeOutput = computed(() => {
  if (!selectedOutputNodeId.value) return null
  return runner.nodeOutputs.value[selectedOutputNodeId.value] ?? null
})

/** 输入对话框：确认提交 */
function handleInputSubmit() {
  if (!inputDialogValue.value.trim()) return
  runner.submitInput(inputDialogValue.value)
  inputDialogValue.value = ''
}

/** 输入对话框：取消 */
function handleInputCancel() {
  runner.cancelInput()
  inputDialogValue.value = ''
}

/** 输入对话框：回车提交 */
function handleInputKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    handleInputSubmit()
  }
}

// 输入对话框弹出时自动聚焦
const inputTextarea = ref<HTMLTextAreaElement>()
watch(() => runner.pendingInput.value, (val) => {
  if (val) {
    inputDialogValue.value = ''
    nextTick(() => inputTextarea.value?.focus())
  }
})

/** 执行进度百分比 */
const progressPercent = computed(() => {
  if (runner.totalNodes === 0) return 0
  return Math.min(100, Math.round((runner.completedNodes / runner.totalNodes) * 100))
})

async function handleSave() {
  syncToStore()
  const wfName = `工作流 ${new Date().toLocaleString()}`
  await store.save(props.agentId, wfName)
  emit('saved', wfName)
}

async function handleRun() {
  const liveNodes = getNodes.value
  if (liveNodes.length === 0) return
  syncToStore()
  // 打开聊天式测试侧边栏，不等 runner 启动
  showChatSidebar.value = true
  chatMessages.value = []
  chatLoading.value = false
  chatStopped.value = false
  showRunPanel.value = true
  showExecutionPanel.value = true
}

function handleStop() {
  runner.stop()
  if (showChatSidebar.value) {
    chatStopped.value = true
  }
}

/** 聊天侧边栏：发送消息 → 启动 runner */
async function handleChatSend(text: string) {
  if (chatLoading.value) return  // 防止并发调用
  chatMessages.value.push({ role: 'user', content: text })
  chatLoading.value = true
  chatStopped.value = false

  try {
    await runner.run(
      store.nodes as WorkflowNodeT[],
      store.edges as WorkflowEdgeT[],
      (nodeId, chunk) => {
        const state = runner.nodeStates.get(nodeId)
        if (state && state.status === 'running') {
          state.output += chunk
        }
      },
      text,  // inputOverride：直接注入到 input 节点
    )

    // runner 执行完毕后回显结果
    if (chatStopped.value) {
      chatMessages.value.push({ role: 'system', content: '已停止' })
    } else {
      const output = runner.outputText.value
      if (output) {
        chatMessages.value.push({ role: 'assistant', content: output })
      } else {
        chatMessages.value.push({ role: 'system', content: '工作流执行完毕' })
      }
    }
  } catch (e) {
    chatMessages.value.push({ role: 'system', content: `执行出错: ${(e as Error).message}` })
  } finally {
    chatLoading.value = false
    chatStopped.value = false
  }
}

/** 聊天侧边栏：关闭 */
function handleChatClose() {
  showChatSidebar.value = false
  chatMessages.value = []
}

function handleClear() {
  const ids = getNodes.value.map(n => n.id)
  if (ids.length > 0) removeNodes(ids)
  edges.value = []
  setEdges([])
  runner.reset()
  showRunPanel.value = false
  showExecutionPanel.value = false
  configDrawerVisible.value = false
  selectedNodeId.value = null
  showChatSidebar.value = false
  chatMessages.value = []
  store.newWorkflow()
}

/** 聚焦到指定节点（供执行面板"查看详情"使用） */
function focusNode(nodeId: string) {
  const node = getNodes.value.find(n => n.id === nodeId)
  if (!node) return
  const { setCenter } = useVueFlow()
  setCenter(node.position.x + 110, node.position.y + 60, { zoom: 1.2, duration: 400 })
}

// ──── 键盘快捷键 ─────────────────────────────────────────
function isEditableFocused(): boolean {
  const el = document.activeElement
  if (!el) return false
  const tag = el.tagName.toLowerCase()
  if (tag === 'input' || tag === 'textarea' || tag === 'select') return true
  if ((el as HTMLElement).isContentEditable) return true
  return false
}

function handleKeydown(e: KeyboardEvent) {
  if (isEditableFocused()) return

  const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0
  const mod = isMac ? e.metaKey : e.ctrlKey

  // Ctrl+Z / Cmd+Z → Undo
  if (mod && !e.shiftKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    undo()
    return
  }

  // Ctrl+Shift+Z / Cmd+Shift+Z → Redo
  if (mod && e.shiftKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    redo()
    return
  }

  // Delete / Backspace → 优先删除选中的边，其次删除选中的节点
  if (e.key === 'Delete' || e.key === 'Backspace') {
    const selectedEdges = getSelectedEdges.value
    if (selectedEdges.length > 0) {
      e.preventDefault()
      deleteSelectedEdges()
      return
    }

    const selected = getSelectedNodes.value
    if (selected.length > 0) {
      e.preventDefault()
      const ids = selected.map(n => n.id)
      removeNodes(ids)
      edges.value = edges.value.filter(e => !ids.includes(e.source) && !ids.includes(e.target))
      syncToStore()
      pushSnapshot()
    }
    return
  }

  // Ctrl+A / Cmd+A → 全选
  if (mod && e.key.toLowerCase() === 'a') {
    e.preventDefault()
    const allIds = getNodes.value.map(n => n.id)
    for (const n of getNodes.value) n.selected = true
    addSelectedNodes(allIds)
    return
  }
}
</script>

<template>
  <div class="workflow-canvas">
    <!-- ═══ 左侧工具条（内嵌在画布容器中） ═══ -->
    <aside class="workflow-canvas__toolbar" :class="{ collapsed: panelCollapsed }">
      <div class="toolbar__header">
        节点面板
        <button
          class="toolbar__test-btn"
          :class="{ 'toolbar__test-btn--running': runner.running.value }"
          :title="runner.running.value ? '停止运行' : '测试运行工作流'"
          @click="runner.running.value ? handleStop() : handleRun()"
        >
          {{ runner.running.value ? '⏹ 停止' : '▶ 测试运行' }}
        </button>
        <button class="toolbar__collapse-btn" title="折叠面板" @click="panelCollapsed = !panelCollapsed">
          {{ panelCollapsed ? '\u25B6' : '\u25C0' }}
        </button>
      </div>
      <template v-if="!panelCollapsed">
      <div class="toolbar__hint-top">拖拽或点击添加节点</div>

      <div
        v-for="group in panelGroups"
        :key="group.key"
        class="toolbar__group"
      >
        <button
          class="toolbar__group-toggle"
          @click="group.expanded = !group.expanded"
        >
          <span class="toolbar__group-arrow">{{ group.expanded ? '\u25BE' : '\u25B8' }}</span>
          {{ group.label }}
        </button>
        <div v-show="group.expanded" class="toolbar__group-items">
          <button
            v-for="nt in nodeTypes.filter(n => n.group === group.key)"
            :key="nt.type"
            class="toolbar__btn"
            :style="{ '--accent': nt.color }"
            :title="nt.desc"
            draggable="true"
            @click="addNode(nt.type)"
            @dragstart="onDragStart($event, nt.type)"
          >
            <span class="toolbar__btn-stripe" :style="{ background: nt.color }"></span>
            <span class="toolbar__icon" :style="{ color: nt.color }">{{ nt.icon }}</span>
            <div class="toolbar__btn-body">
              <span class="toolbar__label">{{ nt.label }}</span>
              <span class="toolbar__desc">{{ nt.desc }}</span>
            </div>
          </button>
        </div>
      </div>
      </template>
    </aside>

    <!-- ═══ 画布区域 ═══ -->
    <main
      ref="canvasRef"
      class="workflow-canvas__flow-wrap"
      @dragover.prevent
      @drop="onDrop"
    >
      <VueFlow
        :nodes="getNodes"
        :edges="executionEdges"
        :edge-types="edgeTypes"
        :default-edge-options="defaultEdgeOptions"
        :fit-view-on-init="false"
        :snap-to-grid="true"
        :snap-grid="[15, 15]"
        :connect-on-click="false"
        :zoom-on-double-click="false"
        :zoom-on-scroll="false"
        :pan-on-scroll="true"
        class="workflow-canvas__flow"
        @node-double-click="({ node }) => openNodeConfig(node)"
        @pane-click="closeConfig"
        @node-drag-stop="pushSnapshot"
        @edge-update="onEdgeUpdate"
        @edge-remove="onEdgeRemove"
      >
        <Background :gap="20" :size="1" pattern-color="#e2e8f0" />
        <Controls position="bottom-left" />
        <MiniMap
          position="bottom-right"
          :pannable="true"
          :zoomable="true"
          mask-color="rgba(15,23,42,0.06)"
          :node-stroke-color="(n: any) => TYPE_NODE_COLORS[n.data?.kind] || '#8b5cf6'"
          :node-color="(n: any) => TYPE_NODE_COLORS[n.data?.kind] || '#8b5cf6'"
        />
      </VueFlow>

      <!-- 执行进度条（位于底部操作栏上方） -->
      <div v-if="runner.running.value || runner.completedNodes > 0" class="workflow-canvas__progress">
        <div
          class="workflow-canvas__progress-fill"
          :style="{ width: progressPercent + '%' }"
        ></div>
        <span class="workflow-canvas__progress-label">
          {{ runner.completedNodes }}/{{ runner.totalNodes }} 节点已完成
        </span>
      </div>

      <!-- 底部操作栏 -->
      <div class="workflow-canvas__actions">
        <button class="wf-action-btn" title="撤销 Ctrl+Z" :disabled="undoStack.length === 0" @click="undo">↩</button>
        <button class="wf-action-btn" title="重做 Ctrl+Shift+Z" :disabled="redoStack.length === 0" @click="redo">↪</button>
        <span class="wf-action-sep"></span>
        <button class="wf-action-btn" title="适应画布" @click="fitView({ padding: 0.2, duration: 300 })">⊞</button>
        <button class="wf-action-btn" title="全屏" @click="toggleFullscreen">⛶</button>
        <span class="wf-action-sep"></span>
        <el-button size="small" plain round @click="handleClear">清空画布</el-button>
        <el-button size="small" type="primary" round plain :loading="store.saving" @click="handleSave()">
          保存
        </el-button>
        <el-button
          size="small"
          type="success"
          round
          :loading="runner.running.value"
          :disabled="getNodes.length === 0"
          @click="handleRun"
        >
          {{ runner.running.value ? '运行中...' : '▶ 运行' }}
        </el-button>
        <el-button
          v-if="runner.running.value"
          size="small"
          type="danger"
          round
          plain
          @click="handleStop"
        >
          ⏹ 停止
        </el-button>
        <span class="wf-action-spacer"></span>
        <el-button size="small" plain round @click="showRunPanel = !showRunPanel">
          {{ showRunPanel ? '隐藏日志' : '运行日志' }}
        </el-button>
      </div>
    </main>

    <!-- ═══ 右侧：节点配置抽屉 ═══ -->
    <AppDrawer
      v-model:visible="configDrawerVisible"
      title="⚙️ 节点配置"
      :width="400"
    >
      <WorkflowNodeConfigDrawer
        v-if="selectedNode"
        :node-id="selectedNodeId!"
        :node="selectedNode"
        :agents="agentStore.list"
        :label-fn="labelOf"
        @update="(data) => handleNodeConfigUpdate(selectedNodeId!, data)"
        @delete="handleDeleteNode(selectedNodeId!)"
      />
    </AppDrawer>

    <!-- ═══ 运行面板（右下角浮窗） ═══ -->
    <Transition name="slide-up">
      <WorkflowRunPanel
        v-if="showRunPanel"
        :running="runner.running.value"
        :logs="runner.logs"
        :output-text="runner.outputText"
        :node-states="runner.nodeStates"
        @close="showRunPanel = false"
      />
    </Transition>

    <!-- ═══ 执行日志侧面板（右侧滑入） ═══ -->
    <WorkflowExecutionPanel
      v-model:visible="showExecutionPanel"
      :node-states="runner.nodeExecutionStatuses"
      :node-errors="runner.nodeErrors"
      :logs="runner.logs"
      :running="runner.running.value"
      @focus-node="(id: string) => focusNode(id)"
    />

    <!-- ═══ 交互式输入侧边栏（右侧滑入，无遮罩） ═══ -->
    <Transition name="slide-in-right">
      <aside v-if="runner.pendingInput.value" class="wf-input-sidebar">
        <div class="wf-input-sidebar__header">
          <h3>请输入 {{ runner.pendingInput.value?.variableName }}</h3>
          <p class="sub">用于节点 {{ runner.pendingInput.value?.nodeName }}</p>
        </div>
        <textarea
          ref="inputTextarea"
          v-model="inputDialogValue"
          class="wf-input-sidebar__textarea"
          placeholder="请输入数据，支持多行文本..."
          @keydown="handleInputKeydown"
        ></textarea>
        <div class="wf-input-sidebar__actions">
          <el-button size="small" plain @click="handleInputCancel">取消</el-button>
          <el-button size="small" type="primary" :disabled="!inputDialogValue.trim()" @click="handleInputSubmit">
            运行
          </el-button>
        </div>
      </aside>
    </Transition>

    <!-- ═══ 聊天式测试侧边栏（替代原有交互弹窗） ═══ -->
    <WorkflowChatSidebar
      :visible="showChatSidebar"
      :messages="chatMessages"
      :loading="chatLoading"
      :running="runner.running.value"
      @send="handleChatSend"
      @stop="handleStop"
      @close="handleChatClose"
    />

    <!-- ═══ 节点输出值查看弹窗 ═══ -->
    <div v-if="selectedOutputNodeId && selectedNodeOutput !== null" class="wf-output-popup-overlay" @click.self="selectedOutputNodeId = null">
      <div class="wf-output-popup">
        <div class="wf-output-popup__header">
          <span>节点输出值</span>
          <button class="wf-output-popup__close" @click="selectedOutputNodeId = null">&times;</button>
        </div>
        <pre class="wf-output-popup__content">{{ typeof selectedNodeOutput === 'string' ? selectedNodeOutput : JSON.stringify(selectedNodeOutput, null, 2) }}</pre>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
/** MiniMap 节点颜色映射 */
const TYPE_NODE_COLORS: Record<string, string> = {
  input: '#6366f1',
  agent: '#8b5cf6',
  knowledge: '#0ea5e9',
  tool: '#f59e0b',
  condition: '#f97316',
  output: '#10b981',
  http_request: '#06b6d4',
  loop: '#f59e0b',
  code: '#10b981',
  parallel: '#8b5cf6',
  webhook: '#3b82f6',
}
</script>

<style lang="scss" scoped>
.workflow-canvas {
  position: relative;
  display: flex;
  // flex-direction: column;
  height: 100%;
  flex: 1;
  min-height: 480px;
  border: 1px solid var(--wf-node-border);
  border-radius: 0 0 $radius-md;
  overflow: hidden;
  background: var(--wf-bg);

  // ── 左侧工具条（节点面板） ──
  &__toolbar {
    width: 220px;
    flex-shrink: 0;
    background: var(--wf-node-bg);
    border-right: 1px solid var(--wf-node-border);
    padding: 10px 8px;
    display: flex;
    flex-direction: column;
    gap: 2px;
    overflow-y: auto;

    .toolbar__header {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--wf-text-secondary);
      padding: 2px 6px 6px;
    }

    .toolbar__hint-top {
      font-size: 11px;
      color: var(--wf-text-secondary);
      padding: 0 6px 8px;
      border-bottom: 1px solid var(--wf-node-border);
      margin-bottom: 4px;
    }

    // ── 分组 ──
    .toolbar__group {
      margin-bottom: 2px;
    }

    .toolbar__group-toggle {
      display: flex;
      align-items: center;
      gap: 4px;
      width: 100%;
      padding: 6px 6px;
      border: none;
      background: transparent;
      cursor: pointer;
      font-size: 11.5px;
      font-weight: 600;
      color: var(--wf-text-secondary);
      text-align: left;
      border-radius: 5px;
      transition: background 0.12s;

      &:hover {
        background: var(--wf-bg);
      }
    }

    .toolbar__group-arrow {
      font-size: 10px;
      width: 12px;
      display: inline-block;
      color: var(--wf-text-secondary);
    }

    .toolbar__group-items {
      padding: 2px 0 4px;
    }

    // ── 卡片式按钮 ──
    .toolbar__btn {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
      padding: 8px 8px 8px 4px;
      border: 1px solid var(--wf-node-border);
      border-radius: 7px;
      background: var(--wf-node-bg);
      cursor: pointer;
      font-size: 12px;
      color: var(--wf-text-primary);
      transition: all 0.12s ease;
      text-align: left;
      position: relative;
      overflow: hidden;

      &:hover {
        background: var(--wf-bg);
        border-color: var(--accent);
        box-shadow: 0 1px 4px rgba(0,0,0,0.05);
        transform: translateY(-0.5px);
      }

      &:active {
        transform: translateY(0);
      }
    }

    .toolbar__btn-stripe {
      position: absolute;
      left: 0;
      top: 0;
      bottom: 0;
      width: 3px;
      border-radius: 2px 0 0 2px;
    }

    .toolbar__icon {
      font-size: 14px;
      line-height: 1;
      flex-shrink: 0;
      width: 18px;
      text-align: center;
      margin-left: 3px;
    }

    .toolbar__btn-body {
      flex: 1;
      min-width: 0;
    }

    .toolbar__label {
      display: block;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 500;
      font-size: 12px;
    }

    .toolbar__desc {
      display: block;
      font-size: 10.5px;
      color: var(--wf-text-secondary);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }

  // ── 画布主区域 ──
  &__flow-wrap {
    flex: 1;
    display: flex;
    flex-direction: column;
    position: relative;
    min-width: 0;
    background: var(--wf-bg);
  }

  &__flow {
    flex: 1;
  }

  // ── MiniMap 缩略图 ──
  :deep(.vue-flow__minimap) {
    border-radius: 8px;
    box-shadow: 0 2px 12px rgba(0, 0, 0, 0.12);
    background: rgba(248, 250, 252, 0.85);
    backdrop-filter: blur(6px);
    border: 1px solid var(--wf-node-border);
    overflow: hidden;
    margin-bottom: 48px; // 给底栏留空间
    margin-right: 4px;
  }

  // ── 底部操作栏 ──
  &__actions {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
    background: var(--wf-toolbar-bg);
    border-top: 1px solid var(--wf-node-border);
    flex-shrink: 0;
    z-index: 10;
  }

  // ── 执行进度条 ──
  &__progress {
    position: relative;
    height: 22px;
    background: #E2E8F0;
    border-radius: 0;
    flex-shrink: 0;
    z-index: 9;
    overflow: hidden;
  }

  &__progress-fill {
    height: 100%;
    background: #7C3AED;
    border-radius: 0;
    transition: width 0.3s ease;
    min-width: 0;
  }

  &__progress-label {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    font-size: 10px;
    font-weight: 600;
    color: #475569;
    white-space: nowrap;
    pointer-events: none;
    text-shadow: 0 0 4px rgba(255,255,255,0.7);
  }
}

// ── 底部操作栏按钮 ──
.wf-action-btn {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--wf-node-border);
  border-radius: 6px;
  background: var(--wf-node-bg);
  color: var(--wf-text-secondary);
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
  padding: 0;
  transition: all 0.12s;

  &:hover:not(:disabled) {
    border-color: var(--color-primary, #6366f1);
    color: var(--color-primary, #6366f1);
  }

  &:disabled {
    opacity: 0.35;
    cursor: not-allowed;
  }
}

.wf-action-sep {
  width: 1px;
  height: 20px;
  background: var(--wf-node-border);
  margin: 0 2px;
}

.wf-action-spacer {
  flex: 1;
}

// 运行面板滑入动画
.slide-up-enter-active,
.slide-up-leave-active {
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-up-enter-from,
.slide-up-leave-to {
  opacity: 0;
  transform: translateY(16px) scale(0.97);
}

// ── 全屏模式 ──
.workflow-canvas:fullscreen,
.workflow-canvas:-webkit-full-screen {
  border-radius: 0;
  border: none;

  .workflow-canvas__toolbar {
    border-radius: 0;
  }
}

// ── 节点面板折叠 ──
.workflow-canvas__toolbar {
  transition: width 0.25s ease;

  &.collapsed {
    width: 42px;
    min-width: 42px;
    padding: 10px 6px;

    .toolbar__header {
      justify-content: center;
      font-size: 0;
      padding: 2px 0;
    }

    .toolbar__collapse-btn {
      margin-left: 0;
    }

    .toolbar__hint-top,
    .toolbar__group {
      display: none;
    }
  }
}

.toolbar__collapse-btn {
  margin-left: auto;
  width: 22px;
  height: 22px;
  border: 1px solid var(--wf-node-border);
  border-radius: 4px;
  background: transparent;
  cursor: pointer;
  font-size: 9px;
  color: var(--wf-text-secondary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  flex-shrink: 0;

  &:hover {
    background: var(--wf-bg);
    color: var(--color-primary, #6366f1);
    border-color: var(--color-primary, #6366f1);
  }
}

// ── 测试运行按钮 ──
.toolbar__test-btn {
  margin-left: auto;
  margin-right: 6px;
  background: #7C3AED;
  color: white;
  border: none;
  border-radius: 8px;
  padding: 5px 12px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s;
  flex-shrink: 0;

  &:hover {
    background: #6D28D9;
    transform: translateY(-0.5px);
  }

  &--running {
    background: #EF4444;

    &:hover {
      background: #DC2626;
    }
  }
}

// ── 连线动画 ──
@keyframes dash-flow {
  to {
    stroke-dashoffset: -12;
  }
}

:deep(.vue-flow__edge.animated) {
  .vue-flow__edge-path {
    stroke-dasharray: 6 4;
    animation: dash-flow 0.5s linear infinite;
  }
}

// 执行中连线：紫色虚线 + 流动动画
:deep(.vue-flow__edge.edge--running) {
  .vue-flow__edge-path {
    stroke-dasharray: 8 4;
    animation: dash-flow 0.5s linear infinite;
  }
}

// ── 连线颜色过渡 ──
:deep(.vue-flow__edge-path) {
  transition: stroke 0.3s ease;
}

// ── 边选中高亮 ──
:deep(.vue-flow__edge.selected) {
  .vue-flow__edge-path {
    stroke: #EF4444 !important;
    stroke-width: 2.5 !important;
  }

  .vue-flow__arrowhead path {
    fill: #EF4444 !important;
  }
}

// ════════════════════════════════════════
// 交互式输入侧边栏（右侧滑入，无遮罩层）
// ════════════════════════════════════════
.wf-input-sidebar {
  position: absolute;
  top: 0;
  right: 0;
  width: 420px;
  max-width: 42vw;
  height: 100%;
  background: #fff;
  border-left: 1px solid #e2e8f0;
  box-shadow: -4px 0 24px rgba(0, 0, 0, 0.08);
  z-index: 50;
  display: flex;
  flex-direction: column;
  padding: 24px;

  &__header {
    flex-shrink: 0;

    h3 {
      margin: 0 0 4px;
      font-size: 16px;
      color: #1e293b;
    }

    .sub {
      font-size: 12px;
      color: #94a3b8;
      margin-bottom: 16px;
    }
  }

  &__textarea {
    flex: 1;
    width: 100%;
    min-height: 120px;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 10px 12px;
    font-size: 14px;
    resize: none;
    font-family: inherit;

    &:focus {
      outline: none;
      border-color: #7c3aed;
    }
  }

  &__actions {
    flex-shrink: 0;
    display: flex;
    gap: 8px;
    justify-content: flex-end;
    margin-top: 16px;
    padding-top: 12px;
    border-top: 1px solid #f1f5f9;
  }
}

// 侧边栏滑入动画
.slide-in-right-enter-active,
.slide-in-right-leave-active {
  transition: transform 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}
.slide-in-right-enter-from,
.slide-in-right-leave-to {
  transform: translateX(100%);
}

// ════════════════════════════════════════
// 节点输出值查看弹窗
// ════════════════════════════════════════
.wf-output-popup-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.3);
  z-index: 1000;
  display: flex;
  align-items: center;
  justify-content: center;
}

.wf-output-popup {
  background: #fff;
  border-radius: 12px;
  padding: 20px 24px;
  width: 560px;
  max-width: 90vw;
  max-height: 70vh;
  box-shadow: 0 20px 60px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;

  &__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 12px;
    font-size: 14px;
    font-weight: 600;
    color: #1e293b;
  }

  &__close {
    width: 28px;
    height: 28px;
    border: none;
    background: transparent;
    cursor: pointer;
    font-size: 20px;
    color: #94a3b8;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;

    &:hover {
      background: #f1f5f9;
      color: #475569;
    }
  }

  &__content {
    flex: 1;
    overflow: auto;
    margin: 0;
    padding: 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    font-size: 12px;
    line-height: 1.6;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: #334155;
    white-space: pre-wrap;
    word-break: break-all;
  }
}
</style>

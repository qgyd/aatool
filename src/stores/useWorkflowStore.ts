import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import type { Workflow, WorkflowGraph, WorkflowNode, WorkflowEdge } from '@/types/workflow'
import { workflowAPI } from '@/api/modules/workflow.api'

/**
 * useWorkflowStore — 工作流编排状态管理。
 *
 * 职责：
 * - 按 agentId 拉取工作流列表
 * - 维护当前编辑中的工作流（nodes / edges）
 * - 保存 / 新建 / 删除
 *
 * 与既有 useAgentStore 一致：IPC 失败时静默降级，不阻塞画布编辑。
 */
export const useWorkflowStore = defineStore('workflow', () => {
  const list = ref<Workflow[]>([])
  const current = ref<Workflow | null>(null)
  /** 内部节点数组（Vue Flow v-model 绑定） */
  const _nodes = ref<WorkflowNode[]>([])
  /** 内部边数组（Vue Flow v-model 绑定） */
  const _edges = ref<WorkflowEdge[]>([])
  const loading = ref(false)
  const saving = ref(false)

  // ──── 公开 computed（用于 v-model） ─────────────────────

  const nodes = computed({
    get: () => _nodes.value,
    set: (val) => { _nodes.value = val },
  })

  const edges = computed({
    get: () => _edges.value,
    set: (val) => { _edges.value = val },
  })

  async function safeIPC<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn() } catch { return fallback }
  }

  async function fetchList(agentId: string) {
    loading.value = true
    list.value = await safeIPC(() => workflowAPI.list(agentId), [])
    loading.value = false
  }

  /** 载入某个工作流到画布 */
  function loadWorkflow(wf: Workflow | null) {
    current.value = wf
    _nodes.value = wf?.graph?.nodes ? JSON.parse(JSON.stringify(wf.graph.nodes)) : []
    _edges.value = wf?.graph?.edges ? JSON.parse(JSON.stringify(wf.graph.edges)) : []
  }

  /** 新建一个空白工作流（本地态，保存时才落库） */
  function newWorkflow() {
    current.value = null
    _nodes.value = []
    _edges.value = []
  }

  function currentGraph(): WorkflowGraph {
    return {
      nodes: JSON.parse(JSON.stringify(_nodes.value)),
      edges: JSON.parse(JSON.stringify(_edges.value)),
    }
  }

  /** 保存当前画布到数据库 */
  async function save(agentId: string, name: string) {
    saving.value = true
    try {
      const graph = currentGraph()
      const saved = await workflowAPI.save(agentId, graph, name, current.value?.id)
      if (saved) {
        current.value = saved
        // 刷新列表中的对应项
        const idx = list.value.findIndex(w => w.id === saved.id)
        if (idx >= 0) list.value[idx] = saved
        else list.value.unshift(saved)
      }
      return saved
    } finally {
      saving.value = false
    }
  }

  async function remove(id: string) {
    list.value = list.value.filter(w => w.id !== id)
    if (current.value?.id === id) newWorkflow()
    await safeIPC(() => workflowAPI.remove(id), undefined)
  }

  return {
    list,
    current,
    nodes,
    edges,
    loading,
    saving,
    fetchList,
    loadWorkflow,
    newWorkflow,
    currentGraph,
    save,
    remove,
  }
})

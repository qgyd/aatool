import { invoke } from '../request'
import type { Workflow, WorkflowGraph } from '@/types/workflow'

export const workflowAPI = {
  /** 列出某智能体下的所有工作流 */
  list: (agentId: string) =>
    invoke<Workflow[]>('workflow:list', agentId),

  /** 获取单个工作流 */
  detail: (id: string) =>
    invoke<Workflow | null>('workflow:detail', id),

  /** 新建工作流 */
  create: (agentId: string, name: string, graph: WorkflowGraph) =>
    invoke<Workflow>('workflow:create', agentId, name, graph),

  /**
   * 保存工作流（有 id 则更新，无 id 则新建）。
   * 约定：参数顺序 (agentId, graph, name?, id?)
   */
  save: (agentId: string, graph: WorkflowGraph, name?: string, id?: string) =>
    invoke<Workflow>('workflow:save', agentId, graph, name, id),

  /** 删除工作流 */
  remove: (id: string) =>
    invoke<void>('workflow:remove', id),
}

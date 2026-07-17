import { getDatabase } from '../database'

/** 流程图结构（与渲染端 src/types/workflow.ts 对齐，主进程仅做 JSON 存取）。 */
export interface WorkflowGraph {
  nodes: Array<Record<string, unknown>>
  edges: Array<Record<string, unknown>>
}

export interface WorkflowRecord {
  id: string
  agentId: string
  name: string
  graph: WorkflowGraph
  createdAt: string
  updatedAt: string
}

interface WorkflowRow {
  id: string
  agent_id: string
  name: string
  graph: string
  created_at: string
  updated_at: string
}

function rowToRecord(row: WorkflowRow): WorkflowRecord {
  let graph: WorkflowGraph = { nodes: [], edges: [] }
  try {
    const parsed = JSON.parse(row.graph)
    if (parsed && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
      graph = { nodes: parsed.nodes, edges: parsed.edges }
    }
  } catch {
    /* 损坏的 graph 回退为空图 */
  }
  return {
    id: row.id,
    agentId: row.agent_id,
    name: row.name,
    graph,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const workflowService = {
  list(agentId: string): WorkflowRecord[] {
    const rows = getDatabase()
      .prepare('SELECT * FROM workflows WHERE agent_id = ? ORDER BY updated_at DESC')
      .all(agentId) as WorkflowRow[]
    return rows.map(rowToRecord)
  },

  detail(id: string): WorkflowRecord | null {
    const row = getDatabase().prepare('SELECT * FROM workflows WHERE id = ?').get(id) as WorkflowRow | undefined
    return row ? rowToRecord(row) : null
  },

  create(agentId: string, name: string, graph: WorkflowGraph): WorkflowRecord {
    const db = getDatabase()
    const id = crypto.randomUUID()
    db.prepare(
      'INSERT INTO workflows (id, agent_id, name, graph) VALUES (?, ?, ?, ?)'
    ).run(id, agentId, name || '未命名工作流', JSON.stringify(graph ?? { nodes: [], edges: [] }))
    return this.detail(id)!
  },

  save(agentId: string, graph: WorkflowGraph, name?: string, id?: string): WorkflowRecord {
    const db = getDatabase()
    // 已有则更新，否则新建
    if (id) {
      const existing = db.prepare('SELECT id FROM workflows WHERE id = ?').get(id) as { id: string } | undefined
      if (existing) {
        db.prepare(
          "UPDATE workflows SET graph = ?, name = COALESCE(?, name), updated_at = datetime('now') WHERE id = ?"
        ).run(JSON.stringify(graph ?? { nodes: [], edges: [] }), name ?? null, id)
        return this.detail(id)!
      }
    }
    return this.create(agentId, name || '未命名工作流', graph)
  },

  remove(id: string): void {
    getDatabase().prepare('DELETE FROM workflows WHERE id = ?').run(id)
  },
}

import { getDatabase } from '../database'

/** better-sqlite3 返回的原始行（snake_case 列名） */
interface AgentRow {
  id: string
  name: string
  description: string
  avatar: string
  model: string
  system_prompt: string
  temperature: number
  max_tokens: number
  knowledge_base_ids: string
  tools: string
  is_active: number
  config: string
  created_at: string
  updated_at: string
}

/** 前端期望的 camelCase 格式 */
interface AgentDTO {
  id: string
  name: string
  description: string
  avatar: string
  model: string
  systemPrompt: string
  temperature: number
  maxTokens: number
  knowledgeBaseIds: string[]
  tools: string[]
  isActive: boolean
  config: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

function mapRow(row: AgentRow | undefined): AgentDTO | null {
  if (!row) return null
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    avatar: row.avatar,
    model: row.model,
    systemPrompt: row.system_prompt,
    temperature: row.temperature,
    maxTokens: row.max_tokens,
    knowledgeBaseIds: JSON.parse(row.knowledge_base_ids || '[]'),
    tools: JSON.parse(row.tools || '[]'),
    isActive: row.is_active === 1,
    config: JSON.parse(row.config || '{}'),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

function mapRows(rows: AgentRow[]): AgentDTO[] {
  return rows.map(r => mapRow(r)!).filter(Boolean)
}

export const agentService = {
  list(): AgentDTO[] {
    const rows = getDatabase().prepare('SELECT * FROM agents ORDER BY updated_at DESC').all() as AgentRow[]
    return mapRows(rows)
  },

  detail(id: string): AgentDTO | null {
    const row = getDatabase().prepare('SELECT * FROM agents WHERE id = ?').get(id) as AgentRow | undefined
    return mapRow(row)
  },

  create(data: { name: string; description?: string; model?: string; systemPrompt?: string; knowledgeBaseIds?: string[]; tools?: string[]; temperature?: number; maxTokens?: number }) {
    const db = getDatabase()
    const id = crypto.randomUUID()
    db.prepare(
      'INSERT INTO agents (id, name, description, model, system_prompt, temperature, max_tokens, knowledge_base_ids, tools) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id, data.name, data.description ?? '', data.model ?? 'gpt-4', data.systemPrompt ?? '',
      data.temperature ?? 0.7, data.maxTokens ?? 4096,
      JSON.stringify(data.knowledgeBaseIds ?? []), JSON.stringify(data.tools ?? [])
    )
    return this.detail(id)
  },

  update(id: string, data: Record<string, unknown>) {
    const db = getDatabase()
    const fields: string[] = []
    const values: unknown[] = []

    // 修复：补充 knowledge_base_ids 和 tools 到 allowedFields
    const fieldMap: Record<string, string> = {
      name: 'name',
      description: 'description',
      model: 'model',
      system_prompt: 'system_prompt',
      systemPrompt: 'system_prompt',  // 支持 camelCase
      temperature: 'temperature',
      max_tokens: 'max_tokens',
      maxTokens: 'max_tokens',  // 支持 camelCase
      knowledge_base_ids: 'knowledge_base_ids',
      knowledgeBaseIds: 'knowledge_base_ids',  // 支持 camelCase
      tools: 'tools',
      is_active: 'is_active',
      isActive: 'is_active',
    }

    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        fields.push(`${col} = ?`)
        // JSON 字段需要序列化
        if (col === 'knowledge_base_ids' || col === 'tools') {
          values.push(JSON.stringify(data[key]))
        } else if (col === 'is_active') {
          values.push(data[key] ? 1 : 0)
        } else {
          values.push(data[key])
        }
      }
    }

    if (fields.length === 0) return this.detail(id)
    fields.push("updated_at = datetime('now')")
    values.push(id)
    db.prepare(`UPDATE agents SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return this.detail(id)
  },

  remove(id: string) {
    getDatabase().prepare('DELETE FROM agents WHERE id = ?').run(id)
  },
}

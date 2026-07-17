import { getDatabase } from '../database'
import { encryptionService } from './encryption.service'

/**
 * AI 提供商类型（与前端 src/types/model.ts 保持一致）
 */
export type AIProvider = 'deepseek' | 'qianwen' | 'openai' | 'ollama' | 'custom'

/**
 * 前端期望的模型配置类型（camelCase）。
 * 与 src/types/model.ts 中的 AIModelConfig 结构一致，
 * 通过结构化类型兼容，IPC 序列化后前端可直接使用。
 */
export interface AIModelConfig {
  id: string
  name: string
  provider: AIProvider
  baseURL: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
  isActive: boolean
  isDefault: boolean
  /** 是否支持视觉（图片）输入 */
  supportsVision: boolean
  config: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

/**
 * 数据库行类型（snake_case）
 */
export interface AIModelConfigRow {
  id: string
  name: string
  provider: string
  base_url: string
  api_key: string
  model: string
  temperature: number
  max_tokens: number
  is_active: number
  is_default: number
  supports_vision: number
  config: string
  created_at: string
  updated_at: string
}

/**
 * 将数据库行（snake_case）映射为前端类型（camelCase）。
 *
 * 安全策略：apiKey 字段始终返回空字符串 ''。
 * 前端不应通过 list/detail/create/update 获取明文 apiKey，
 * 而应通过 `model:get-api-key` IPC 单独获取解密后的 API Key。
 *
 * @param row 数据库原始行（snake_case）
 * @returns 前端期望的 camelCase 配置对象
 */
function mapRowToConfig(row: AIModelConfigRow): AIModelConfig {
  let config: Record<string, unknown> = {}
  if (row.config) {
    try {
      config = JSON.parse(row.config)
    } catch {
      // JSON 解析失败时返回空对象，避免前端崩溃
      config = {}
    }
  }
  return {
    id: row.id,
    name: row.name,
    provider: row.provider as AIProvider,
    baseURL: row.base_url,
    apiKey: '', // 安全考虑：不通过 list/detail 暴露 apiKey 明文
    model: row.model,
    temperature: row.temperature,
    maxTokens: row.max_tokens,
    isActive: row.is_active === 1,
    isDefault: row.is_default === 1,
    supportsVision: row.supports_vision === 1,
    config,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

/**
 * 修复历史脏数据的标志位，确保 repairIfNeeded 只执行一次。
 */
let repaired = false

/**
 * 修复历史脏数据：name 为空的记录用 provider 或 model 填充，
 * 如果没有任何模型被设为默认，将第一个启用的模型设为默认。
 * 在 list() 首次调用时执行，幂等且仅执行一次。
 */
function repairIfNeeded(): void {
  if (repaired) return
  repaired = true
  const db = getDatabase()
  // 修复 name 为空的记录
  const emptyNameRows = db.prepare('SELECT id, provider, model FROM ai_model_configs WHERE name = ? OR name IS NULL').all('') as { id: string; provider: string; model: string }[]
  for (const row of emptyNameRows) {
    const fallbackName = row.model || row.provider
    db.prepare('UPDATE ai_model_configs SET name = ? WHERE id = ?').run(fallbackName, row.id)
  }
  // 如果没有任何默认模型，将第一个启用的模型设为默认
  const hasDefault = db.prepare('SELECT COUNT(*) as count FROM ai_model_configs WHERE is_default = 1').get() as { count: number }
  if (hasDefault.count === 0) {
    const firstActive = db.prepare('SELECT id FROM ai_model_configs WHERE is_active = 1 ORDER BY created_at ASC LIMIT 1').get() as { id: string } | undefined
    if (firstActive) {
      db.prepare('UPDATE ai_model_configs SET is_default = 1 WHERE id = ?').run(firstActive.id)
    }
  }
}

export const modelService = {
  /**
   * 根据 ID 获取数据库原始行（内部方法）。
   * 仅供需要原始 snake_case 字段的方法使用（如 getDecryptedApiKey）。
   *
   * @param id 模型配置 ID
   * @returns 数据库原始行，不存在时返回 null
   */
  findById(id: string): AIModelConfigRow | null {
    return getDatabase()
      .prepare('SELECT * FROM ai_model_configs WHERE id = ?')
      .get(id) as AIModelConfigRow | null
  },

  /**
   * 获取所有模型配置列表（camelCase 格式）。
   * @returns 模型配置数组，按默认模型优先、创建时间升序排列
   */
  list(): AIModelConfig[] {
    repairIfNeeded()
    const rows = getDatabase()
      .prepare('SELECT * FROM ai_model_configs ORDER BY is_default DESC, created_at ASC')
      .all() as AIModelConfigRow[]
    return rows.map(mapRowToConfig)
  },

  /**
   * 获取单个模型配置详情（camelCase 格式）。
   * @param id 模型配置 ID
   * @returns 模型配置，不存在时返回 null
   */
  detail(id: string): AIModelConfig | null {
    const row = this.findById(id)
    if (!row) return null
    return mapRowToConfig(row)
  },

  /**
   * 创建新的模型配置。
   * @param data 模型配置数据（camelCase，apiKey 为明文，会被加密存储）
   * @returns 新创建的模型配置（apiKey 字段为空字符串），失败时返回 null
   */
  create(data: {
    name: string; provider: string; baseURL: string; apiKey: string;
    model: string; temperature?: number; maxTokens?: number; supportsVision?: boolean
  }): AIModelConfig | null {
    const db = getDatabase()
    const id = crypto.randomUUID()
    const encryptedKey = data.apiKey ? encryptionService.encrypt(data.apiKey) : ''

    // name 为空时 fallback：优先用 model 标识，其次用 provider
    const name = (data.name && data.name.trim()) ? data.name : (data.model || data.provider)

    // 第一个模型自动设为默认
    const existingCount = db.prepare('SELECT COUNT(*) as count FROM ai_model_configs').get() as { count: number }
    const isDefault = existingCount.count === 0 ? 1 : 0

    db.prepare(`
      INSERT INTO ai_model_configs (id, name, provider, base_url, api_key, model, temperature, max_tokens, supports_vision, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, name, data.provider, data.baseURL, encryptedKey, data.model,
      data.temperature ?? 0.7, data.maxTokens ?? 4096, data.supportsVision ? 1 : 0, isDefault
    )
    return this.detail(id)
  },

  /**
   * 更新模型配置。
   * fieldMap 负责 camelCase → snake_case 的列名映射，
   * 布尔字段（isActive, supportsVision）会转换为 0/1 整数存储。
   *
   * @param id 模型配置 ID
   * @param data 更新数据（camelCase 键值对）
   * @returns 更新后的模型配置，不存在时返回 null
   */
  update(id: string, data: Record<string, unknown>): AIModelConfig | null {
    const db = getDatabase()
    const fields: string[] = []
    const values: unknown[] = []
    const fieldMap: Record<string, string> = {
      name: 'name', provider: 'provider', baseURL: 'base_url', apiKey: 'api_key',
      model: 'model', temperature: 'temperature', maxTokens: 'max_tokens',
      isActive: 'is_active', supportsVision: 'supports_vision',
    }
    for (const [key, col] of Object.entries(fieldMap)) {
      if (data[key] !== undefined) {
        if (key === 'apiKey') {
          // 只有非空 apiKey 才更新；空字符串表示用户未重新输入，
          // 跳过以保护已存储的加密 API Key 不被覆盖
          if (typeof data[key] === 'string' && data[key] !== '') {
            fields.push(`${col} = ?`)
            values.push(encryptionService.encrypt(data[key] as string))
          }
        } else if (key === 'supportsVision' || key === 'isActive') {
          // 布尔字段转换为 0/1 整数（SQLite 不支持布尔类型）
          fields.push(`${col} = ?`)
          values.push(data[key] ? 1 : 0)
        } else {
          fields.push(`${col} = ?`)
          values.push(data[key])
        }
      }
    }
    if (fields.length === 0) return this.detail(id)
    fields.push("updated_at = datetime('now')")
    values.push(id)
    db.prepare(`UPDATE ai_model_configs SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return this.detail(id)
  },

  /**
   * 删除模型配置。
   * @param id 模型配置 ID
   */
  remove(id: string): void {
    getDatabase().prepare('DELETE FROM ai_model_configs WHERE id = ?').run(id)
  },

  /**
   * 设置默认模型（取消其他模型的默认标记）。
   * @param id 要设为默认的模型配置 ID
   * @returns 更新后的完整模型配置列表（camelCase 格式）
   */
  setDefault(id: string): AIModelConfig[] {
    const db = getDatabase()
    db.transaction(() => {
      db.prepare('UPDATE ai_model_configs SET is_default = 0').run()
      db.prepare("UPDATE ai_model_configs SET is_default = 1, updated_at = datetime('now') WHERE id = ?").run(id)
    })()
    return this.list()
  },

  /**
   * 获取默认且已启用的模型配置。
   * @returns 默认模型配置（camelCase 格式），不存在时返回 null
   */
  getDefault(): AIModelConfig | null {
    const row = getDatabase()
      .prepare('SELECT * FROM ai_model_configs WHERE is_default = 1 AND is_active = 1 LIMIT 1')
      .get() as AIModelConfigRow | null
    if (!row) return null
    return mapRowToConfig(row)
  },

  /**
   * 获取解密后的 API Key（用于 IPC `model:get-api-key`）。
   * 返回明文，仅用于内存中传递给 renderer 的 fetch 请求。
   *
   * 注意：此方法使用 findById 获取原始行，以访问加密的 api_key 字段。
   *
   * @param id 模型配置 ID
   * @returns 解密后的 API Key 明文，不存在或未设置时返回 null
   */
  getDecryptedApiKey(id: string): string | null {
    const row = this.findById(id)
    if (!row) return null
    if (!row.api_key) return null
    return encryptionService.decrypt(row.api_key)
  },
}

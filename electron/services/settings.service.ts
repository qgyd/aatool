import { getDatabase } from '../database'

/** 支持的设置键白名单，防止随意写入 */
const ALLOWED_KEYS = new Set([
  'app.autoStart',
  'app.minimizeToTray',
  'app.fontSize',
  'app.language',
  'app.sidebarCollapsed',
  'app.shortcuts',
])

/** 设置值的类型签名 */
export interface SettingEntry {
  key: string
  value: string
  updatedAt: string
}

export const settingsService = {
  /** 获取所有设置，返回 key→value 映射 */
  getAll(): Record<string, unknown> {
    const db = getDatabase()
    const rows = db.prepare('SELECT key, value FROM settings').all() as SettingEntry[]
    const result: Record<string, unknown> = {}
    for (const row of rows) {
      try {
        result[row.key] = JSON.parse(row.value)
      } catch {
        result[row.key] = row.value
      }
    }
    return result
  },

  /** 获取单个设置 */
  get(key: string): unknown {
    const db = getDatabase()
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
    if (!row) return undefined
    try {
      return JSON.parse(row.value)
    } catch {
      return row.value
    }
  },

  /** 写入单个设置（仅白名单内的 key 允许写入） */
  set(key: string, value: unknown): boolean {
    if (!ALLOWED_KEYS.has(key)) {
      console.warn(`[SettingsService] 不支持的设置键: ${key}`)
      return false
    }
    const db = getDatabase()
    const serialized = JSON.stringify(value)
    db.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    ).run(key, serialized)
    return true
  },

  /** 批量写入设置 */
  setMany(entries: Record<string, unknown>): void {
    const db = getDatabase()
    const update = db.prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
    )
    const tx = db.transaction((items: [string, unknown][]) => {
      for (const [key, value] of items) {
        if (ALLOWED_KEYS.has(key)) {
          update.run(key, JSON.stringify(value))
        }
      }
    })
    tx(Object.entries(entries))
  },

  /** 清除所有设置 */
  clearAll(): void {
    const db = getDatabase()
    db.prepare('DELETE FROM settings').run()
  },
}

import { getDatabase } from '../database'
import { logger } from '../utils/logger'

/**
 * 确保 users 表存在 avatar_local 列（离线头像 base64 兜底）。
 * 用 PRAGMA 检测，缺失才 ALTER，幂等安全，不依赖迁移文件时机，
 * 可修复历史库（迁移未执行 / 版本号冲突）导致的缺列问题。
 */
let avatarColumnEnsured = false
function ensureAvatarLocalColumn(db: ReturnType<typeof getDatabase>): void {
  if (avatarColumnEnsured) return
  const cols = db.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>
  if (!cols.some((c) => c.name === 'avatar_local')) {
    db.exec("ALTER TABLE users ADD COLUMN avatar_local TEXT DEFAULT ''")
    logger.info('[UserService] 已补充 users.avatar_local 列')
  }
  avatarColumnEnsured = true
}

/** 默认管理员用户的完整种子数据 */
const DEFAULT_ADMIN = {
  username: 'Administrator',
  avatar: '',
  email: 'admin@aiplatform.local',
  role: 'admin',
  preferences: JSON.stringify({
    theme: 'system' as const,
    language: 'zh-CN' as const,
    fontSize: 'medium' as const,
    shortcuts: {},
  }),
}

/**
 * 将数据库行的 snake_case 字段名映射为前端期望的 camelCase
 * 同时解析 JSON 字符串字段（preferences）
 */
function mapUserRow(row: Record<string, unknown>): Record<string, unknown> {
  return {
    id: row.id,
    username: row.username,
    avatar: row.avatar ?? '',
    avatarLocal: (row.avatar_local as string) ?? '',
    email: row.email ?? '',
    role: row.role ?? 'user',
    preferences: typeof row.preferences === 'string' ? JSON.parse(row.preferences) : (row.preferences ?? {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const userService = {
  getProfile() {
    const db = getDatabase()
    ensureAvatarLocalColumn(db)
    let raw = db.prepare('SELECT * FROM users LIMIT 1').get() as Record<string, unknown> | undefined
    if (!raw) {
      const id = crypto.randomUUID()
      db.prepare(
        'INSERT INTO users (id, username, avatar, email, role, preferences) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(id, DEFAULT_ADMIN.username, DEFAULT_ADMIN.avatar, DEFAULT_ADMIN.email, DEFAULT_ADMIN.role, DEFAULT_ADMIN.preferences)
      raw = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown>
      logger.info(`[UserService] 已创建默认管理员用户: id=${id}, username=${DEFAULT_ADMIN.username}`)
    }
    return mapUserRow(raw)
  },

  updateProfile(data: { username?: string; avatar?: string; avatarLocal?: string; email?: string; preferences?: Record<string, unknown> }) {
    const db = getDatabase()
    ensureAvatarLocalColumn(db)
    const user = db.prepare('SELECT * FROM users LIMIT 1').get() as Record<string, unknown> | undefined
    if (!user) return this.getProfile()

    const fields: string[] = []
    const values: unknown[] = []
    if (data.username !== undefined) { fields.push('username = ?'); values.push(data.username) }
    if (data.avatar !== undefined) { fields.push('avatar = ?'); values.push(data.avatar) }
    if (data.avatarLocal !== undefined) { fields.push('avatar_local = ?'); values.push(data.avatarLocal) }
    if (data.email !== undefined) { fields.push('email = ?'); values.push(data.email) }
    if (data.preferences !== undefined) {
      // 合并现有 preferences 与传入的 preferences
      const current = typeof user.preferences === 'string' ? JSON.parse(user.preferences) : (user.preferences ?? {})
      const merged = { ...current, ...data.preferences }
      fields.push('preferences = ?'); values.push(JSON.stringify(merged))
    }

    if (fields.length === 0) return mapUserRow(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>)

    fields.push("updated_at = datetime('now')")
    values.push(user.id)
    db.prepare(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as Record<string, unknown>
    return mapUserRow(updated)
  },
}

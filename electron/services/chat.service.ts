import { getDatabase } from '../database'
import { chatSearchService } from './chat-search.service'

export const chatService = {
  sessions(query: { page: number; pageSize: number }) {
    const db = getDatabase()
    const { page, pageSize } = query
    const offset = (page - 1) * pageSize
    const countRow = db.prepare('SELECT COUNT(*) as total FROM chat_sessions').get() as { total: number }
    const data = db.prepare(
      'SELECT * FROM chat_sessions ORDER BY updated_at DESC LIMIT ? OFFSET ?'
    ).all(pageSize, offset)
    return { data, total: countRow.total, page, pageSize }
  },

  messages(sessionId: string) {
    return getDatabase().prepare(
      'SELECT * FROM chat_messages WHERE session_id = ? ORDER BY created_at ASC'
    ).all(sessionId)
  },

  createSession(id?: string, agentId?: string, title?: string) {
    const db = getDatabase()
    const sessionId = id ?? crypto.randomUUID()
    db.prepare('INSERT INTO chat_sessions (id, title, agent_id) VALUES (?, ?, ?)').run(
      sessionId, title ?? '新对话', agentId ?? null
    )
    return db.prepare('SELECT * FROM chat_sessions WHERE id = ?').get(sessionId)
  },

  deleteSession(id: string) {
    getDatabase().prepare('DELETE FROM chat_sessions WHERE id = ?').run(id)
  },

  renameSession(id: string, title: string) {
    getDatabase().prepare(
      "UPDATE chat_sessions SET title = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(title, id)
  },

  togglePin(id: string) {
    const db = getDatabase()
    const row = db.prepare('SELECT is_pinned FROM chat_sessions WHERE id = ?').get(id) as { is_pinned: number } | undefined
    if (!row) return
    db.prepare(
      "UPDATE chat_sessions SET is_pinned = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(row.is_pinned ? 0 : 1, id)
  },

  /**
   * 保存单条消息。
   * 新增 attachments 支持（JSON 字符串）。
   */
  saveMessage(data: {
    id: string; sessionId: string; role: string; content: string;
    tokensUsed?: number; metadata?: string; attachments?: string
  }) {
    const db = getDatabase()
    db.prepare(
      'INSERT OR IGNORE INTO chat_messages (id, session_id, role, content, tokens_used, metadata, attachments) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      data.id, data.sessionId, data.role, data.content,
      data.tokensUsed ?? 0, data.metadata || '{}', data.attachments || null
    )
    db.prepare(
      "UPDATE chat_sessions SET message_count = message_count + 1, updated_at = datetime('now') WHERE id = ?"
    ).run(data.sessionId)
  },

  saveSessionMessages(sessionId: string, messages: Array<{
    id: string; role: string; content: string; tokensUsed?: number;
    metadata?: string; attachments?: string
  }>) {
    const db = getDatabase()
    // 确保 session 存在（IPC 创建失败时的兜底）
    const exists = db.prepare('SELECT id FROM chat_sessions WHERE id = ?').get(sessionId)
    if (!exists) {
      db.prepare('INSERT OR IGNORE INTO chat_sessions (id, title) VALUES (?, ?)').run(sessionId, '历史对话')
    }
    const insert = db.prepare(
      'INSERT OR IGNORE INTO chat_messages (id, session_id, role, content, tokens_used, metadata, attachments) VALUES (?, ?, ?, ?, ?, ?, ?)'
    )
    const update = db.prepare(
      "UPDATE chat_sessions SET message_count = message_count + ?, updated_at = datetime('now') WHERE id = ?"
    )
    const txn = db.transaction(() => {
      for (const msg of messages) {
        insert.run(
          msg.id, sessionId, msg.role, msg.content, msg.tokensUsed ?? 0,
          msg.metadata || '{}', msg.attachments || null
        )
      }
      update.run(messages.length, sessionId)
    })
    txn()
  },

  /**
   * 搜索对话消息。
   */
  searchMessages(request: { keyword: string; sessionId?: string; limit?: number }) {
    return chatSearchService.search(request.keyword, request.sessionId, request.limit ?? 50)
  },

  async sendMessage(_sessionId: string, _message: string) {
    return { ok: true, message: '消息已接收（AI API 待接入）' }
  },
}

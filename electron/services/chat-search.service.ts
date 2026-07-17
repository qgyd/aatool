import { getDatabase } from '../database'
import { logger } from '../utils/logger'

/**
 * ChatSearchService — 对话消息全文搜索（基于 FTS5）。
 */
class ChatSearchServiceClass {
  /**
   * 搜索对话消息。
   *
   * @param keyword   搜索关键词
   * @param sessionId 可选，限定在某个会话内搜索
   * @param limit     返回数量限制，默认 50
   */
  search(keyword: string, sessionId?: string, limit: number = 50): Array<{
    messageId: string
    sessionId: string
    sessionTitle: string
    content: string
    snippet: string
    createdAt: string
    role: string
  }> {
    if (!keyword.trim()) return []

    const db = getDatabase()

    try {
      let sql: string
      let params: unknown[]

      if (sessionId) {
        // 在指定会话内搜索
        sql = `
          SELECT
            cm.id as message_id,
            cm.session_id,
            cs.title as session_title,
            cm.content,
            snippet(chat_messages_fts, 0, '<mark>', '</mark>', '...', 20) as snippet,
            cm.created_at,
            cm.role
          FROM chat_messages_fts
          JOIN chat_messages cm ON cm.rowid = chat_messages_fts.rowid
          JOIN chat_sessions cs ON cs.id = cm.session_id
          WHERE chat_messages_fts MATCH ?
            AND cm.session_id = ?
          ORDER BY rank
          LIMIT ?
        `
        params = [keyword, sessionId, limit]
      } else {
        // 全局搜索
        sql = `
          SELECT
            cm.id as message_id,
            cm.session_id,
            cs.title as session_title,
            cm.content,
            snippet(chat_messages_fts, 0, '<mark>', '</mark>', '...', 20) as snippet,
            cm.created_at,
            cm.role
          FROM chat_messages_fts
          JOIN chat_messages cm ON cm.rowid = chat_messages_fts.rowid
          JOIN chat_sessions cs ON cs.id = cm.session_id
          WHERE chat_messages_fts MATCH ?
          ORDER BY rank
          LIMIT ?
        `
        params = [keyword, limit]
      }

      const rows = db.prepare(sql).all(...params) as Array<{
        message_id: string
        session_id: string
        session_title: string
        content: string
        snippet: string
        created_at: string
        role: string
      }>

      return rows.map(r => ({
        messageId: r.message_id,
        sessionId: r.session_id,
        sessionTitle: r.session_title,
        content: r.content,
        snippet: r.snippet,
        createdAt: r.created_at,
        role: r.role,
      }))
    } catch (err) {
      // FTS5 不可用（如迁移未执行）时，降级为 LIKE 搜索
      logger.warn('[ChatSearch] FTS5 搜索失败，降级为 LIKE 搜索', { error: (err as Error).message })
      return this.searchByLike(keyword, sessionId, limit)
    }
  }

  /**
   * LIKE 降级搜索（FTS5 不可用时）。
   */
  private searchByLike(keyword: string, sessionId?: string, limit: number = 50): Array<{
    messageId: string
    sessionId: string
    sessionTitle: string
    content: string
    snippet: string
    createdAt: string
    role: string
  }> {
    const db = getDatabase()
    const pattern = `%${keyword}%`

    let sql: string
    let params: unknown[]

    if (sessionId) {
      sql = `
        SELECT
          cm.id as message_id,
          cm.session_id,
          cs.title as session_title,
          cm.content,
          cm.created_at,
          cm.role
        FROM chat_messages cm
        JOIN chat_sessions cs ON cs.id = cm.session_id
        WHERE cm.content LIKE ?
          AND cm.session_id = ?
        ORDER BY cm.created_at DESC
        LIMIT ?
      `
      params = [pattern, sessionId, limit]
    } else {
      sql = `
        SELECT
          cm.id as message_id,
          cm.session_id,
          cs.title as session_title,
          cm.content,
          cm.created_at,
          cm.role
        FROM chat_messages cm
        JOIN chat_sessions cs ON cs.id = cm.session_id
        WHERE cm.content LIKE ?
        ORDER BY cm.created_at DESC
        LIMIT ?
      `
      params = [pattern, limit]
    }

    const rows = db.prepare(sql).all(...params) as Array<{
      message_id: string
      session_id: string
      session_title: string
      content: string
      created_at: string
      role: string
    }>

    return rows.map(r => ({
      messageId: r.message_id,
      sessionId: r.session_id,
      sessionTitle: r.session_title,
      content: r.content,
      snippet: this.highlight(r.content, keyword),
      createdAt: r.created_at,
      role: r.role,
    }))
  }

  /**
   * 生成高亮片段（降级搜索用）。
   */
  highlight(content: string, keyword: string): string {
    const idx = content.toLowerCase().indexOf(keyword.toLowerCase())
    if (idx === -1) return content.slice(0, 100)

    const start = Math.max(0, idx - 40)
    const end = Math.min(content.length, idx + keyword.length + 60)
    const prefix = start > 0 ? '...' : ''
    const suffix = end < content.length ? '...' : ''
    const before = content.slice(start, idx)
    const match = content.slice(idx, idx + keyword.length)
    const after = content.slice(idx + keyword.length, end)
    return `${prefix}${before}<mark>${match}</mark>${after}${suffix}`
  }
}

/** 对话搜索服务单例 */
export const chatSearchService = new ChatSearchServiceClass()

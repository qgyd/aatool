import { getDatabase } from '../database'
import { vectorSearchService } from './vector-search.service'
import { embeddingService } from './embedding.service'
import { logger } from '../utils/logger'

/** 分块大小（字符数） */
const CHUNK_SIZE = 512
/** 分块重叠（字符数） */
const CHUNK_OVERLAP = 64

/**
 * 将文本内容分块。
 *
 * @param content  原始文本
 * @param size    每块大小（字符），默认 512
 * @param overlap 重叠字符数，默认 64
 * @returns 分块文本数组
 */
function chunkDocument(content: string, size: number = CHUNK_SIZE, overlap: number = CHUNK_OVERLAP): string[] {
  if (!content) return []
  const chunks: string[] = []
  let start = 0

  while (start < content.length) {
    const end = Math.min(start + size, content.length)
    const chunk = content.slice(start, end).trim()
    if (chunk) chunks.push(chunk)
    if (end >= content.length) break
    start += size - overlap
  }

  return chunks
}

export const knowledgeService = {
  list(query: { page: number; pageSize: number; keyword?: string }) {
    const db = getDatabase()
    const { page, pageSize, keyword } = query
    const offset = (page - 1) * pageSize

    let where = ''
    const params: unknown[] = []
    if (keyword) {
      where = 'WHERE name LIKE ? OR description LIKE ?'
      params.push(`%${keyword}%`, `%${keyword}%`)
    }

    const countRow = db.prepare(`SELECT COUNT(*) as total FROM knowledge_bases ${where}`).get(...params) as { total: number }
    const data = db.prepare(`SELECT * FROM knowledge_bases ${where} ORDER BY updated_at DESC LIMIT ? OFFSET ?`).all(...params, pageSize, offset)

    return { data, total: countRow.total, page, pageSize }
  },

  detail(id: string) {
    return getDatabase().prepare('SELECT * FROM knowledge_bases WHERE id = ?').get(id)
  },

  create(data: { name: string; description?: string }) {
    const db = getDatabase()
    const id = crypto.randomUUID()
    db.prepare('INSERT INTO knowledge_bases (id, name, description) VALUES (?, ?, ?)').run(id, data.name, data.description ?? '')
    return this.detail(id)
  },

  update(id: string, data: { name?: string; description?: string }) {
    const db = getDatabase()
    const fields: string[] = []
    const values: unknown[] = []
    if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name) }
    if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description) }
    if (fields.length === 0) return this.detail(id)
    fields.push("updated_at = datetime('now')")
    values.push(id)
    db.prepare(`UPDATE knowledge_bases SET ${fields.join(', ')} WHERE id = ?`).run(...values)
    return this.detail(id)
  },

  remove(id: string) {
    const db = getDatabase()
    // 级联删除：先删除向量嵌入和分块，再删除文档，最后删除知识库
    db.transaction(() => {
      // 删除该知识库下所有文档的嵌入和分块
      vectorSearchService.deleteByKnowledgeBase(id)
      // 删除知识文档
      db.prepare('DELETE FROM knowledge_documents WHERE knowledge_base_id = ?').run(id)
      // 删除知识库
      db.prepare('DELETE FROM knowledge_bases WHERE id = ?').run(id)
    })()
  },

  search(query: string) {
    return getDatabase().prepare(
      'SELECT * FROM knowledge_documents WHERE content LIKE ? OR title LIKE ? LIMIT 50'
    ).all(`%${query}%`, `%${query}%`)
  },

  /**
   * 上传文档：保存文档内容 → 分块 → 生成 Embedding → 存储向量。
   *
   * @param file  文件信息 { title, content, filePath, fileType, fileSize }
   * @param kbId  知识库 ID
   * @returns 创建的文档记录
   */
  uploadDocument(
    file: { title: string; content: string; filePath?: string; fileType?: string; fileSize?: number },
    kbId: string
  ): { id: string; knowledge_base_id: string; title: string; status: string; chunk_count: number } {
    const db = getDatabase()
    const docId = crypto.randomUUID()

    // 1. 插入文档记录（状态=processing）
    db.prepare(`
      INSERT INTO knowledge_documents (id, knowledge_base_id, title, content, file_path, file_type, file_size, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'processing')
    `).run(docId, kbId, file.title, file.content, file.filePath || '', file.fileType || 'txt', file.fileSize || 0)

    try {
      // 2. 分块
      const chunks = chunkDocument(file.content)

      // 3. 插入分块记录
      const insertChunk = db.prepare(`
        INSERT INTO document_chunks (id, document_id, knowledge_base_id, content, chunk_index, char_count)
        VALUES (?, ?, ?, ?, ?, ?)
      `)

      const chunkIds: string[] = []
      const chunkTexts: string[] = []

      db.transaction(() => {
        for (let i = 0; i < chunks.length; i++) {
          const chunkId = crypto.randomUUID()
          insertChunk.run(chunkId, docId, kbId, chunks[i], i, chunks[i].length)
          chunkIds.push(chunkId)
          chunkTexts.push(chunks[i])
        }
      })()

      // 4. 异步生成 Embedding 并存储向量
      if (chunkTexts.length > 0) {
        this.embedDocumentChunks(chunkIds, chunkTexts, kbId).then(() => {
          // 更新文档状态为已完成
          db.prepare(`
            UPDATE knowledge_documents
            SET status = 'completed', chunk_count = ?, updated_at = datetime('now')
            WHERE id = ?
          `).run(chunks.length, docId)

          // 更新知识库文档计数
          db.prepare(`
            UPDATE knowledge_bases
            SET document_count = document_count + 1, updated_at = datetime('now')
            WHERE id = ?
          `).run(kbId)
        }).catch((err) => {
          logger.error('[Knowledge] Embedding 生成失败', { docId, error: (err as Error).message })
          db.prepare(`UPDATE knowledge_documents SET status = 'error', updated_at = datetime('now') WHERE id = ?`).run(docId)
        })
      } else {
        // 空文档直接标记完成
        db.prepare(`
          UPDATE knowledge_documents SET status = 'completed', chunk_count = 0, updated_at = datetime('now') WHERE id = ?
        `).run(docId)
      }

      return { id: docId, knowledge_base_id: kbId, title: file.title, status: 'processing', chunk_count: chunks.length }
    } catch (err) {
      logger.error('[Knowledge] 文档上传失败', { error: (err as Error).message })
      db.prepare(`UPDATE knowledge_documents SET status = 'error', updated_at = datetime('now') WHERE id = ?`).run(docId)
      throw err
    }
  },

  /**
   * 异步生成 Embedding 并存储。
   */
  async embedDocumentChunks(chunkIds: string[], chunkTexts: string[], kbId: string): Promise<void> {
    const vectors = await embeddingService.embedBatch(chunkTexts)
    const items = chunkIds.map((chunkId, i) => ({ chunkId, kbId, vector: vectors[i] }))
    vectorSearchService.storeEmbeddingsBatch(items)
  },

  /**
   * 对已存在的文档重新生成 Embedding。
   */
  async embedDocument(documentId: string): Promise<{ chunkCount: number; embeddingCount: number }> {
    const db = getDatabase()

    // 获取文档内容
    const doc = db.prepare('SELECT * FROM knowledge_documents WHERE id = ?').get(documentId) as {
      id: string; knowledge_base_id: string; content: string; title: string
    } | undefined

    if (!doc) throw new Error(`文档不存在: ${documentId}`)

    // 删除旧的分块和嵌入
    vectorSearchService.deleteByDocument(documentId)

    // 重新分块
    const chunks = chunkDocument(doc.content)
    const insertChunk = db.prepare(`
      INSERT INTO document_chunks (id, document_id, knowledge_base_id, content, chunk_index, char_count)
      VALUES (?, ?, ?, ?, ?, ?)
    `)

    const chunkIds: string[] = []
    const chunkTexts: string[] = []

    db.transaction(() => {
      for (let i = 0; i < chunks.length; i++) {
        const chunkId = crypto.randomUUID()
        insertChunk.run(chunkId, documentId, doc.knowledge_base_id, chunks[i], i, chunks[i].length)
        chunkIds.push(chunkId)
        chunkTexts.push(chunks[i])
      }
    })()

    // 生成 Embedding
    if (chunkTexts.length > 0) {
      await this.embedDocumentChunks(chunkIds, chunkTexts, doc.knowledge_base_id)
    }

    // 更新文档状态
    db.prepare(`
      UPDATE knowledge_documents SET status = 'completed', chunk_count = ?, updated_at = datetime('now') WHERE id = ?
    `).run(chunks.length, documentId)

    return { chunkCount: chunks.length, embeddingCount: chunks.length }
  },

  /**
   * 删除文档（级联删除分块和嵌入）。
   */
  removeDocument(id: string): void {
    const db = getDatabase()
    // 删除嵌入和分块
    vectorSearchService.deleteByDocument(id)
    // 删除文档
    db.prepare('DELETE FROM knowledge_documents WHERE id = ?').run(id)
  },

  /**
   * 向量检索（混合检索）。
   */
  async vectorSearch(request: {
    query: string
    knowledgeBaseIds: string[]
    topK?: number
    vectorWeight?: number
    keywordWeight?: number
  }) {
    return vectorSearchService.hybridSearch(request)
  },

  /**
   * 重建知识库下所有文档的嵌入。
   * 遍历该知识库的所有文档，逐一重新生成 Embedding。
   */
  async rebuildEmbeddings(knowledgeBaseId: string): Promise<{ documentCount: number; totalChunks: number }> {
    const db = getDatabase()
    const docs = db.prepare(
      'SELECT id FROM knowledge_documents WHERE knowledge_base_id = ?'
    ).all(knowledgeBaseId) as { id: string }[]

    let totalChunks = 0
    for (const doc of docs) {
      const result = await this.embedDocument(doc.id)
      totalChunks += result.chunkCount
    }

    logger.info('[Knowledge] 知识库嵌入重建完成', { knowledgeBaseId, documentCount: docs.length, totalChunks })
    return { documentCount: docs.length, totalChunks }
  },
}

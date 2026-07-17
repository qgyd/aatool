import { getDatabase } from '../database'
import { embeddingService } from './embedding.service'
import { logger } from '../utils/logger'
import { EMBEDDING_DIMENSION } from '../utils/model-downloader'

/**
 * 混合检索的中间结果（内部使用）。
 */
interface ChunkResult {
  chunkId: string
  documentId: string
  knowledgeBaseId: string
  content: string
  chunkIndex: number
  documentTitle: string
  distance: number  // sqlite-vec 返回的 L2 距离（越小越相似）
}

/**
 * 检索请求参数（从 renderer 传入）。
 */
export interface HybridSearchParams {
  query: string
  knowledgeBaseIds: string[]
  topK?: number
  vectorWeight?: number
  keywordWeight?: number
}

/**
 * VectorSearchService — 混合检索（向量 0.7 + 关键词 0.3）。
 *
 * 使用 sqlite-vec 进行 KNN 向量搜索，结合 LIKE 关键词搜索，
 * 结果归一化后加权融合。
 */
class VectorSearchServiceClass {
  private db = getDatabase

  /**
   * 向量检索：使用 sqlite-vec vec0 KNN 搜索。
   */
  searchByVector(queryVector: number[], kbIds: string[], topK: number): ChunkResult[] {
    const db = this.db()

    try {
      // 将向量序列化为 Float32Array Blob
      const vectorBlob = Buffer.from(new Float32Array(queryVector).buffer)

      // 构建 KB 过滤条件
      const kbPlaceholders = kbIds.map(() => '?').join(',')

      // sqlite-vec KNN 查询语法
      const sql = `
        SELECT
          de.chunk_id,
          de.knowledge_base_id,
          de.distance,
          dc.document_id,
          dc.content,
          dc.chunk_index,
          kd.title as document_title
        FROM (
          SELECT chunk_id, knowledge_base_id, distance
          FROM document_embeddings
          WHERE embedding MATCH ?
            AND k = ?
            AND knowledge_base_id IN (${kbPlaceholders})
          ORDER BY distance
        ) de
        JOIN document_chunks dc ON dc.id = de.chunk_id
        JOIN knowledge_documents kd ON kd.id = dc.document_id
      `

      const stmt = db.prepare(sql)
      const rows = stmt.all(vectorBlob, topK * 2, ...kbIds) as Array<{
        chunk_id: string
        knowledge_base_id: string
        distance: number
        document_id: string
        content: string
        chunk_index: number
        document_title: string
      }>

      return rows.map(r => ({
        chunkId: r.chunk_id,
        documentId: r.document_id,
        knowledgeBaseId: r.knowledge_base_id,
        content: r.content,
        chunkIndex: r.chunk_index,
        documentTitle: r.document_title,
        distance: r.distance,
      }))
    } catch (err) {
      logger.error('[VectorSearch] 向量检索失败', { error: (err as Error).message })
      return []
    }
  }

  /**
   * 关键词检索：使用 LIKE 模糊匹配。
   */
  searchByKeyword(query: string, kbIds: string[], topK: number): ChunkResult[] {
    const db = this.db()
    const kbPlaceholders = kbIds.map(() => '?').join(',')

    try {
      const sql = `
        SELECT
          dc.id as chunk_id,
          dc.document_id,
          dc.knowledge_base_id,
          dc.content,
          dc.chunk_index,
          kd.title as document_title
        FROM document_chunks dc
        JOIN knowledge_documents kd ON kd.id = dc.document_id
        WHERE dc.content LIKE ?
          AND dc.knowledge_base_id IN (${kbPlaceholders})
        LIMIT ?
      `

      const rows = db.prepare(sql).all(`%${query}%`, ...kbIds, topK * 2) as Array<{
        chunk_id: string
        document_id: string
        knowledge_base_id: string
        content: string
        chunk_index: number
        document_title: string
      }>

      return rows.map(r => ({
        chunkId: r.chunk_id,
        documentId: r.document_id,
        knowledgeBaseId: r.knowledge_base_id,
        content: r.content,
        chunkIndex: r.chunk_index,
        documentTitle: r.document_title,
        distance: 1.0, // 关键词检索没有距离，用 1.0 表示最远
      }))
    } catch (err) {
      logger.error('[VectorSearch] 关键词检索失败', { error: (err as Error).message })
      return []
    }
  }

  /**
   * 混合检索：向量相似度 + 关键词匹配，加权融合。
   */
  async hybridSearch(params: HybridSearchParams): Promise<{
    chunkId: string
    documentId: string
    knowledgeBaseId: string
    content: string
    score: number
    vectorScore: number
    keywordScore: number
    documentTitle: string
    chunkIndex: number
  }[]> {
    const {
      query,
      knowledgeBaseIds: kbIds,
      topK = 5,
      vectorWeight = 0.7,
      keywordWeight = 0.3,
    } = params

    if (kbIds.length === 0) return []

    // 1. 向量检索
    let queryVector: number[]
    try {
      queryVector = await embeddingService.embed(query)
    } catch (err) {
      logger.warn('[VectorSearch] Embedding 生成失败，仅使用关键词检索', { error: (err as Error).message })
      queryVector = new Array(EMBEDDING_DIMENSION).fill(0)
    }

    const vectorResults = this.searchByVector(queryVector, kbIds, topK)
    const keywordResults = this.searchByKeyword(query, kbIds, topK)

    // 2. 归一化向量得分（distance 越小越相似，转换为 0~1 的得分）
    const maxDist = Math.max(...vectorResults.map(r => r.distance), 0.001)
    const minDist = Math.min(...vectorResults.map(r => r.distance), 0)
    const distRange = Math.max(maxDist - minDist, 0.001)

    // 3. 合并结果，按 chunkId 去重
    const chunkMap = new Map<string, {
      chunkId: string
      documentId: string
      knowledgeBaseId: string
      content: string
      chunkIndex: number
      documentTitle: string
      vectorScore: number
      keywordScore: number
    }>()

    // 向量结果
    for (const r of vectorResults) {
      // 归一化：distance 越小，score 越高
      const vectorScore = 1 - ((r.distance - minDist) / distRange)
      chunkMap.set(r.chunkId, {
        chunkId: r.chunkId,
        documentId: r.documentId,
        knowledgeBaseId: r.knowledgeBaseId,
        content: r.content,
        chunkIndex: r.chunkIndex,
        documentTitle: r.documentTitle,
        vectorScore,
        keywordScore: 0,
      })
    }

    // 关键词结果
    for (const r of keywordResults) {
      const existing = chunkMap.get(r.chunkId)
      if (existing) {
        existing.keywordScore = 1.0 // 关键词匹配得分
      } else {
        chunkMap.set(r.chunkId, {
          chunkId: r.chunkId,
          documentId: r.documentId,
          knowledgeBaseId: r.knowledgeBaseId,
          content: r.content,
          chunkIndex: r.chunkIndex,
          documentTitle: r.documentTitle,
          vectorScore: 0,
          keywordScore: 1.0,
        })
      }
    }

    // 4. 加权融合并排序
    const results = Array.from(chunkMap.values()).map(r => ({
      chunkId: r.chunkId,
      documentId: r.documentId,
      knowledgeBaseId: r.knowledgeBaseId,
      content: r.content,
      score: r.vectorScore * vectorWeight + r.keywordScore * keywordWeight,
      vectorScore: r.vectorScore,
      keywordScore: r.keywordScore,
      documentTitle: r.documentTitle,
      chunkIndex: r.chunkIndex,
    }))

    results.sort((a, b) => b.score - a.score)

    return results.slice(0, topK)
  }

  /**
   * 存储向量嵌入。
   */
  storeEmbeddings(chunkId: string, kbId: string, vector: number[]): void {
    const db = this.db()
    try {
      const vectorBlob = Buffer.from(new Float32Array(vector).buffer)
      db.prepare(
        'INSERT INTO document_embeddings (embedding, chunk_id, knowledge_base_id) VALUES (?, ?, ?)'
      ).run(vectorBlob, chunkId, kbId)
    } catch (err) {
      logger.error('[VectorSearch] 存储嵌入失败', { error: (err as Error).message })
      throw err
    }
  }

  /**
   * 批量存储向量嵌入。
   */
  storeEmbeddingsBatch(items: Array<{ chunkId: string; kbId: string; vector: number[] }>): void {
    const db = this.db()
    const stmt = db.prepare(
      'INSERT INTO document_embeddings (embedding, chunk_id, knowledge_base_id) VALUES (?, ?, ?)'
    )
    const txn = db.transaction(() => {
      for (const item of items) {
        const vectorBlob = Buffer.from(new Float32Array(item.vector).buffer)
        stmt.run(vectorBlob, item.chunkId, item.kbId)
      }
    })
    txn()
  }

  /**
   * 删除指定文档的所有向量嵌入。
   */
  deleteByDocument(documentId: string): void {
    const db = this.db()
    try {
      // 先删除 chunks，document_embeddings 通过 chunk_id 关联（手动删除）
      const chunkIds = db.prepare('SELECT id FROM document_chunks WHERE document_id = ?').all(documentId) as { id: string }[]
      if (chunkIds.length === 0) return

      const placeholders = chunkIds.map(() => '?').join(',')
      db.prepare(`DELETE FROM document_embeddings WHERE chunk_id IN (${placeholders})`).run(...chunkIds.map(c => c.id))
      db.prepare('DELETE FROM document_chunks WHERE document_id = ?').run(documentId)
    } catch (err) {
      logger.error('[VectorSearch] 删除文档嵌入失败', { error: (err as Error).message })
    }
  }

  /**
   * 删除指定知识库的所有向量嵌入。
   */
  deleteByKnowledgeBase(kbId: string): void {
    const db = this.db()
    try {
      db.prepare('DELETE FROM document_embeddings WHERE knowledge_base_id = ?').run(kbId)
      db.prepare('DELETE FROM document_chunks WHERE knowledge_base_id = ?').run(kbId)
    } catch (err) {
      logger.error('[VectorSearch] 删除知识库嵌入失败', { error: (err as Error).message })
    }
  }
}

/** 向量检索服务单例 */
export const vectorSearchService = new VectorSearchServiceClass()

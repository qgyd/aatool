export interface KnowledgeBase {
  id: string
  name: string
  description: string
  icon: string
  documentCount: number
  createdAt: string
  updatedAt: string
}

export interface KnowledgeDocument {
  id: string
  knowledgeBaseId: string
  title: string
  content: string
  filePath: string
  fileType: 'pdf' | 'txt' | 'md' | 'docx' | 'html'
  fileSize: number
  chunkCount: number
  status: 'pending' | 'processing' | 'completed' | 'error'
  tags: string[]
  metadata: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface KnowledgeQuery {
  baseId?: string
  keyword?: string
  status?: string
  page: number
  pageSize: number
}

/** 文档分块 */
export interface DocumentChunk {
  id: string
  documentId: string
  knowledgeBaseId: string
  content: string
  chunkIndex: number
  charCount: number
  createdAt: string
}

/** 向量检索结果 */
export interface VectorSearchResult {
  chunkId: string
  documentId: string
  knowledgeBaseId: string
  content: string
  /** 综合得分 (0~1) */
  score: number
  /** 向量相似度得分 */
  vectorScore: number
  /** 关键词匹配得分 */
  keywordScore: number
  documentTitle: string
  chunkIndex: number
}

/** 混合检索请求 */
export interface HybridSearchRequest {
  query: string
  knowledgeBaseIds: string[]
  /** 返回 Top-K 结果，默认 5 */
  topK?: number
  /** 向量检索权重，默认 0.7 */
  vectorWeight?: number
  /** 关键词检索权重，默认 0.3 */
  keywordWeight?: number
}

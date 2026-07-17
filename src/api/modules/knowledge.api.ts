import { invoke } from '../request'
import type { KnowledgeBase, KnowledgeDocument, KnowledgeQuery, VectorSearchResult, HybridSearchRequest } from '@/types/knowledge'
import type { PaginatedResponse } from '@/types/api'

export const knowledgeAPI = {
  list: (query: KnowledgeQuery) =>
    invoke<PaginatedResponse<KnowledgeBase>>('knowledge:list', query),

  detail: (id: string) =>
    invoke<KnowledgeBase>('knowledge:detail', id),

  create: (data: Partial<KnowledgeBase>) =>
    invoke<KnowledgeBase>('knowledge:create', data),

  update: (id: string, data: Partial<KnowledgeBase>) =>
    invoke<KnowledgeBase>('knowledge:update', id, data),

  remove: (id: string) =>
    invoke<void>('knowledge:remove', id),

  search: (query: string) =>
    invoke<KnowledgeDocument[]>('knowledge:search', query),

  /** 对文档生成 Embedding（分块+向量化） */
  embedDocument: (documentId: string) =>
    invoke<{ chunkCount: number; embeddingCount: number }>('knowledge:embed-document', documentId),

  /** 向量混合检索 */
  vectorSearch: (request: HybridSearchRequest) =>
    invoke<VectorSearchResult[]>('knowledge:vector-search', request),

  /** 重建知识库嵌入 */
  rebuildEmbeddings: (knowledgeBaseId: string) =>
    invoke<void>('knowledge:rebuild-embeddings', knowledgeBaseId),
}

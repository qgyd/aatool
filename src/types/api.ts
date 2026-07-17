export interface ApiResponse<T> {
  code: number
  data: T
  message: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  pageSize: number
}

/**
 * IPC 通道映射 — 用于类型安全的 IPC 调用。
 * 此接口仅用于文档与类型参考，实际调用通过 useIPC 的泛型参数完成。
 */
export interface IPCChannelMap {
  // ===== 知识库 =====
  'knowledge:list': (query: { page: number; pageSize: number; keyword?: string }) => Promise<{ data: unknown[]; total: number; page: number; pageSize: number }>
  'knowledge:detail': (id: string) => Promise<unknown>
  'knowledge:create': (data: { name: string; description?: string }) => Promise<unknown>
  'knowledge:update': (id: string, data: { name?: string; description?: string }) => Promise<unknown>
  'knowledge:remove': (id: string) => Promise<void>
  'knowledge:search': (query: string) => Promise<unknown[]>

  // 新增 - 知识库向量检索
  'knowledge:embed-document': (documentId: string) => Promise<{ chunkCount: number; embeddingCount: number }>
  'knowledge:vector-search': <T>(request: import('./knowledge').HybridSearchRequest) => Promise<import('./knowledge').VectorSearchResult[]>
  'knowledge:rebuild-embeddings': (knowledgeBaseId: string) => Promise<void>

  // ===== 模型 =====
  'model:list': () => Promise<unknown[]>
  'model:detail': (id: string) => Promise<unknown>
  'model:create': (data: Record<string, unknown>) => Promise<unknown>
  'model:update': (id: string, data: Record<string, unknown>) => Promise<unknown>
  'model:remove': (id: string) => Promise<void>
  'model:set-default': (id: string) => Promise<unknown[]>
  'model:get-default': () => Promise<unknown | null>

  // 新增 - 模型加密
  'model:get-api-key': (modelId: string) => Promise<string | null>

  // ===== 对话 =====
  'chat:sessions': (query: { page: number; pageSize: number }) => Promise<{ data: unknown[]; total: number; page: number; pageSize: number }>
  'chat:messages': (sessionId: string) => Promise<unknown[]>
  'chat:create-session': (id?: string, agentId?: string, title?: string) => Promise<unknown>
  'chat:delete-session': (id: string) => Promise<void>
  'chat:rename-session': (id: string, title: string) => Promise<void>
  'chat:toggle-pin': (id: string) => Promise<void>
  'chat:save-session-messages': (sessionId: string, messages: Array<{ id: string; role: string; content: string; tokensUsed?: number; attachments?: string }>) => Promise<void>

  // 新增 - 对话搜索
  'chat:search-messages': (request: import('./chat').ChatSearchRequest) => Promise<import('./chat').ChatSearchResult[]>

  // ===== 应用 =====
  'app:get-version': () => Promise<string>
  'app:install-update': () => Promise<void>

  // 新增 - 数据备份
  'app:export-data': () => Promise<{ success: boolean; path?: string; error?: string }>
  'app:import-data': () => Promise<{ success: boolean; error?: string }>

  // 新增 - 首次检测
  'app:check-onboarding': () => Promise<{ needsOnboarding: boolean }>
}

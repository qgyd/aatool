import { invoke } from '../request'
import type { ChatSession, ChatMessage, ChatSearchRequest, ChatSearchResult } from '@/types/chat'
import type { PaginatedResponse } from '@/types/api'

export const chatAPI = {
  sessions: (query: { page: number; pageSize: number }) =>
    invoke<PaginatedResponse<ChatSession>>('chat:sessions', query),

  messages: (sessionId: string) =>
    invoke<ChatMessage[]>('chat:messages', sessionId),

  createSession: (id?: string, agentId?: string, title?: string) =>
    invoke<ChatSession>('chat:create-session', id, agentId, title),

  deleteSession: (id: string) =>
    invoke<void>('chat:delete-session', id),

  renameSession: (id: string, title: string) =>
    invoke<void>('chat:rename-session', id, title),

  togglePin: (id: string) =>
    invoke<void>('chat:toggle-pin', id),

  saveSessionMessages: (sessionId: string, messages: Array<{ id: string; role: string; content: string; tokensUsed?: number; metadata?: string; attachments?: string }>) =>
    invoke<void>('chat:save-session-messages', sessionId, messages),

  /** 搜索对话消息 */
  searchMessages: (request: ChatSearchRequest) =>
    invoke<ChatSearchResult[]>('chat:search-messages', request),
}

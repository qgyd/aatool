import { defineStore } from 'pinia'
import { ref, reactive, computed } from 'vue'
import type { ChatSession, ChatMessage, ChatSearchRequest, ChatSearchResult } from '@/types/chat'
import type { PaginatedResponse } from '@/types/api'
import { generateUUID } from '@/utils/uuid'
import { chatAPI } from '@/api/modules/chat.api'

export const useChatStore = defineStore('chat', () => {
  const sessions = ref<ChatSession[]>([])
  const activeSessionId = ref<string | null>(null)
  const messages = reactive<Map<string, ChatMessage[]>>(new Map())
  const isStreaming = ref(false)
  const searchResults = ref<ChatSearchResult[]>([])
  const searching = ref(false)

  /** 安全调用 IPC，失败时降级到本地 */
  async function safeIPC<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn() }
    catch { return fallback }
  }

  async function fetchSessions(query = { page: 1, pageSize: 50 }) {
    const res = await safeIPC(
      () => chatAPI.sessions(query),
      { data: sessions.value, total: sessions.value.length, page: 1, pageSize: 50 } as PaginatedResponse<ChatSession>,
    )
    if (res?.data?.length) {
      sessions.value = res.data.sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    }
  }

  async function fetchMessages(sessionId: string) {
    const msgs = await safeIPC(
      () => chatAPI.messages(sessionId),
      messages.get(sessionId) || [],
    )
    messages.set(sessionId, msgs)
  }

  async function createSession(id: string, title?: string): Promise<ChatSession | null> {
    const local: ChatSession = {
      id,
      title: title || '新对话',
      agentId: null,
      messageCount: 0,
      isPinned: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    try {
      const remote = await chatAPI.createSession(id, undefined, title)
      if (remote) {
        sessions.value.unshift(remote)
        return remote
      }
    } catch { /* fall through */ }
    sessions.value.unshift(local)
    return local
  }

  async function deleteSession(id: string) {
    sessions.value = sessions.value.filter(s => s.id !== id)
    messages.delete(id)
    try { await chatAPI.deleteSession(id) } catch { /* 本地已删 */ }
  }

  async function renameSession(id: string, title: string) {
    const s = sessions.value.find(s => s.id === id)
    if (s) s.title = title
    try { await chatAPI.renameSession(id, title) } catch { /* 本地已改 */ }
  }

  async function togglePin(id: string) {
    const s = sessions.value.find(s => s.id === id)
    if (!s) return
    s.isPinned = !s.isPinned
    // 置顶会话排在前面
    sessions.value.sort((a, b) => (b.isPinned ? 1 : 0) - (a.isPinned ? 1 : 0) || new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    try { await chatAPI.togglePin(id) } catch { /* 本地已改 */ }
  }

  async function persistMessages(sessionId: string, msgs: ChatMessage[]) {
    const payload = msgs.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      tokensUsed: m.tokensUsed,
      metadata: JSON.stringify(m.metadata || {}),
      attachments: m.attachments ? JSON.stringify(m.attachments) : undefined,
    }))
    try {
      await chatAPI.saveSessionMessages(sessionId, payload)
    } catch (e) {
      console.warn('[ChatStore] 持久化消息失败:', e)
    }
  }

  /**
   * 搜索对话消息（新增）。
   */
  async function searchMessages(request: ChatSearchRequest) {
    searching.value = true
    searchResults.value = await safeIPC(() => chatAPI.searchMessages(request), [])
    searching.value = false
  }

  function clearSearch() {
    searchResults.value = []
  }

  function setActiveSession(sessionId: string | null) {
    activeSessionId.value = sessionId
  }

  return {
    sessions, activeSessionId, messages, isStreaming,
    searchResults, searching,
    fetchSessions, fetchMessages, createSession, deleteSession, renameSession, togglePin,
    setActiveSession, persistMessages, searchMessages, clearSearch,
  }
})

import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Agent } from '@/types/agent'
import { generateUUID } from '@/utils/uuid'
import { agentAPI } from '@/api/modules/agent.api'

export const useAgentStore = defineStore('agent', () => {
  const list = ref<Agent[]>([])
  const current = ref<Agent | null>(null)
  const loading = ref(false)

  async function safeIPC<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn() } catch { return fallback }
  }

  async function fetchList() {
    loading.value = true
    list.value = await safeIPC(() => agentAPI.list(), list.value)
    loading.value = false
  }

  async function fetchById(id: string) {
    current.value = await safeIPC(() => agentAPI.detail(id), current.value)
  }

  async function create(data: Partial<Agent>): Promise<Agent> {
    const local: Agent = {
      id: generateUUID(),
      name: data.name || '',
      description: data.description || '',
      avatar: data.avatar || '',
      model: data.model || '',
      systemPrompt: data.systemPrompt || '',
      temperature: data.temperature ?? 0.7,
      maxTokens: data.maxTokens ?? 4096,
      knowledgeBaseIds: [],
      tools: [],
      isActive: true,
      config: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    try {
      const remote = await agentAPI.create(data)
      if (remote) { list.value.unshift(remote); return remote }
    } catch { /* fall through */ }
    list.value.unshift(local)
    return local
  }

  async function update(id: string, data: Partial<Agent>) {
    const idx = list.value.findIndex(a => a.id === id)
    if (idx >= 0) Object.assign(list.value[idx], data)
    if (current.value?.id === id) Object.assign(current.value, data)
    try {
      const updated = await agentAPI.update(id, data)
      if (updated) {
        // 用服务端返回的完整数据覆盖，避免字段名不匹配导致丢失
        if (idx >= 0) Object.assign(list.value[idx], updated)
        if (current.value?.id === id) current.value = updated
      }
    } catch { /* 本地已改，乐观更新保留 */ }
  }

  async function remove(id: string) {
    list.value = list.value.filter(a => a.id !== id)
    try { await agentAPI.remove(id) } catch { /* 本地已删 */ }
  }

  return { list, current, loading, fetchList, fetchById, create, update, remove }
})

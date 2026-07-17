import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { KnowledgeBase, KnowledgeQuery, VectorSearchResult, HybridSearchRequest } from '@/types/knowledge'
import type { PaginatedResponse } from '@/types/api'
import { generateUUID } from '@/utils/uuid'
import { knowledgeAPI } from '@/api/modules/knowledge.api'

export const useKnowledgeStore = defineStore('knowledge', () => {
  const list = ref<KnowledgeBase[]>([])
  const current = ref<KnowledgeBase | null>(null)
  const loading = ref(false)
  const pagination = ref({ page: 1, pageSize: 20, total: 0 })

  const hasList = computed(() => list.value.length > 0)

  async function safeIPC<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn() } catch { return fallback }
  }

  async function fetchList(query: KnowledgeQuery) {
    loading.value = true
    const fallback: PaginatedResponse<KnowledgeBase> = {
      data: list.value,
      total: list.value.length,
      page: query.page,
      pageSize: query.pageSize,
    }
    const res = await safeIPC(() => knowledgeAPI.list(query), fallback)
    list.value = res.data
    pagination.value.total = res.total
    loading.value = false
  }

  async function fetchById(id: string) {
    current.value = await safeIPC(() => knowledgeAPI.detail(id), current.value)
  }

  async function create(data: Partial<KnowledgeBase>): Promise<KnowledgeBase> {
    const local: KnowledgeBase = {
      id: generateUUID(),
      name: data.name || '',
      description: data.description || '',
      icon: '',
      documentCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    try {
      const remote = await knowledgeAPI.create(data)
      if (remote) { list.value.unshift(remote); return remote }
    } catch { /* fall through */ }
    list.value.unshift(local)
    return local
  }

  async function remove(id: string) {
    list.value = list.value.filter(k => k.id !== id)
    try { await knowledgeAPI.remove(id) } catch { /* 本地已删 */ }
  }

  /**
   * 向量混合检索（新增）。
   */
  async function vectorSearch(request: HybridSearchRequest): Promise<VectorSearchResult[]> {
    return await safeIPC(() => knowledgeAPI.vectorSearch(request), [])
  }

  return { list, current, loading, pagination, hasList, fetchList, fetchById, create, remove, vectorSearch }
})

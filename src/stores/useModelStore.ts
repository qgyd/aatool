import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { AIModelConfig } from '@/types/model'
import { modelAPI } from '@/api/modules/model.api'

/**
 * 模型 Store — 管理模型配置列表。
 *
 * 重要变更：
 * - 移除 localStorage 明文存储 apiKey（安全修复）
 * - apiKey 仅在内存中通过 IPC 临时获取，不持久化
 */
export const useModelStore = defineStore('model', () => {
  const list = ref<AIModelConfig[]>([])
  const current = ref<AIModelConfig | null>(null)
  const defaultModel = ref<AIModelConfig | null>(null)
  const loading = ref(false)

  /** apiKey 内存缓存：modelId → apiKey（明文，仅运行时，不持久化） */
  const apiKeyCache = ref<Map<string, string>>(new Map())

  const activeModels = computed(() => list.value.filter(m => m.isActive))
  const hasModels = computed(() => list.value.length > 0)

  async function safeIPC<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try { return await fn() } catch { return fallback }
  }

  async function fetchList() {
    loading.value = true
    const remote = await safeIPC(() => modelAPI.list(), null)
    if (remote && remote.length > 0) {
      // 合并远程数据（远程数据是权威来源，直接替换本地列表）
      for (const rm of remote) {
        if (!list.value.find(m => m.id === rm.id)) {
          list.value.push(rm)
        }
      }
    }
    loading.value = false
  }

  async function create(data: Partial<AIModelConfig>): Promise<AIModelConfig> {
    try {
      const remote = await modelAPI.create(data)
      if (remote) {
        list.value.push(remote)
        return remote
      }
    } catch { /* fall through */ }
    // Fallback: 本地创建（IPC 不可用时）
    const local: AIModelConfig = {
      id: crypto.randomUUID(),
      name: data.name || '',
      provider: data.provider || 'deepseek',
      baseURL: data.baseURL || '',
      apiKey: '',  // 不在本地存储 apiKey
      model: data.model || '',
      temperature: data.temperature ?? 0.7,
      maxTokens: data.maxTokens ?? 4096,
      isActive: true,
      isDefault: list.value.length === 0,
      supportsVision: data.supportsVision ?? false,
      config: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    list.value.push(local)
    return local
  }

  async function update(id: string, data: Partial<AIModelConfig>) {
    const idx = list.value.findIndex(m => m.id === id)
    if (idx >= 0) Object.assign(list.value[idx], data)
    // 如果 apiKey 被修改，清除内存缓存
    if (data.apiKey !== undefined) {
      apiKeyCache.value.delete(id)
    }
    try { await modelAPI.update(id, data) } catch { /* 本地已改 */ }
  }

  async function remove(id: string) {
    list.value = list.value.filter(m => m.id !== id)
    apiKeyCache.value.delete(id)
    try { await modelAPI.remove(id) } catch { /* 本地已删 */ }
  }

  async function setDefault(id: string) {
    list.value.forEach(m => (m.isDefault = m.id === id))
    try { list.value = await modelAPI.setDefault(id) } catch { /* 本地已改 */ }
  }

  async function toggleActive(id: string) {
    const m = list.value.find(item => item.id === id)
    if (!m) return
    m.isActive = !m.isActive
    m.updatedAt = new Date().toISOString()
    try { await modelAPI.update(id, { isActive: m.isActive } as Partial<AIModelConfig>) } catch { /* */ }
  }

  async function fetchDefault() {
    defaultModel.value = await safeIPC(() => modelAPI.getDefault(), null)
  }

  /**
   * 获取模型的 API Key（通过 IPC 从主进程 safeStorage 解密）。
   * 结果缓存在内存中，不持久化。
   */
  async function getApiKey(modelId: string): Promise<string> {
    // 检查内存缓存
    if (apiKeyCache.value.has(modelId)) {
      return apiKeyCache.value.get(modelId)!
    }
    // 通过 IPC 获取
    const apiKey = await safeIPC(() => modelAPI.getApiKey(modelId), null)
    if (apiKey) {
      apiKeyCache.value.set(modelId, apiKey)
      return apiKey
    }
    return ''
  }

  /** 清除所有 apiKey 内存缓存 */
  function clearApiKeyCache(): void {
    apiKeyCache.value.clear()
  }

  return {
    list, current, defaultModel, loading, activeModels, hasModels, apiKeyCache,
    fetchList, create, update, remove, setDefault, toggleActive, fetchDefault,
    getApiKey, clearApiKeyCache,
  }
})

import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { User } from '@/types/user'
import { generateUUID } from '@/utils/uuid'
import { userAPI } from '@/api/modules/user.api'

/** 默认用户对象 — 当 IPC 完全不可用时使用 */
function buildDefaultUser(): User {
  return {
    id: generateUUID(),
    username: 'Administrator',
    avatar: '',
    avatarLocal: '',
    email: 'admin@aiplatform.local',
    role: 'admin',
    preferences: { theme: 'system', language: 'zh-CN', fontSize: 'medium', shortcuts: {} },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
}

export const useUserStore = defineStore('user', () => {
  // 立即给一个默认值，**永远不会是 null**，避免空状态 UI
  const currentUser = ref<User>(buildDefaultUser())
  const loading = ref(false)
  const error = ref<string | null>(null)

  const isInitialized = computed(() => currentUser.value !== null)

  /**
   * 加载用户资料（带多重降级保证一定有数据）
   * 1. 先尝试调用 IPC
   * 2. IPC 失败 / 返回 null 时保留默认数据
   * 3. 默认数据也保证 currentUser 不为 null
   */
  async function fetchProfile(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      // 1. 尝试 IPC
      const result = await userAPI.profile().catch(() => null)
      if (result && (result as User).id) {
        currentUser.value = result as User
        return
      }
      // 2. 兜底：保持当前默认值
      console.info('[useUserStore] IPC 未返回有效数据，使用默认账户')
    } catch (e: any) {
      // 3. 异常兜底
      console.warn('[useUserStore] fetchProfile 异常，使用默认数据:', e?.message)
      error.value = e?.message ?? 'fetchProfile failed'
    } finally {
      loading.value = false
    }
  }

  async function updateProfile(data: Partial<User>) {
    // 先本地乐观更新
    Object.assign(currentUser.value, data)
    // 异步持久化到后端
    try {
      const updated = await userAPI.updateProfile(data)
      if (updated) currentUser.value = updated as User
    } catch (e) {
      console.warn('[useUserStore] updateProfile 持久化失败，已本地保存:', e)
    }
  }

  function getUser(): User {
    return currentUser.value
  }

  return { currentUser, loading, error, isInitialized, fetchProfile, updateProfile, getUser }
})

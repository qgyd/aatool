import { invoke } from '../request'
import type { AIModelConfig } from '@/types/model'

export const modelAPI = {
  list: () => invoke<AIModelConfig[]>('model:list'),

  detail: (id: string) => invoke<AIModelConfig>('model:detail', id),

  create: (data: Partial<AIModelConfig>) => invoke<AIModelConfig>('model:create', data),

  update: (id: string, data: Partial<AIModelConfig>) => invoke<AIModelConfig>('model:update', id, data),

  remove: (id: string) => invoke<void>('model:remove', id),

  setDefault: (id: string) => invoke<AIModelConfig[]>('model:set-default', id),

  getDefault: () => invoke<AIModelConfig | null>('model:get-default'),

  /** 获取解密后的 API Key（从主进程 safeStorage 解密，仅用于内存中 fetch 请求） */
  getApiKey: (modelId: string) => invoke<string | null>('model:get-api-key', modelId),
}

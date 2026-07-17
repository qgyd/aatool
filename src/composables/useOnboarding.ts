import { ref } from 'vue'
import { invoke } from '@/api/request'
import { useModelStore } from '@/stores/useModelStore'
import { generateUUID } from '@/utils/uuid'
import type { AIModelConfig } from '@/types/model'

/**
 * useOnboarding — 首次使用引导状态管理。
 *
 * 检测是否需要引导 → 3 步向导（模型 → 智能体 → 对话） → 完成。
 */
export function useOnboarding() {
  const modelStore = useModelStore()
  const needsOnboarding = ref(false)
  const currentStep = ref(0)
  const loading = ref(false)

  /**
   * 检测是否需要首次引导。
   */
  async function checkOnboarding(): Promise<void> {
    try {
      const result = await invoke<{ needsOnboarding: boolean }>('app:check-onboarding')
      needsOnboarding.value = result.needsOnboarding
    } catch {
      needsOnboarding.value = false
    }
  }

  /**
   * 创建默认模型配置。
   */
  async function createModel(data: {
    name: string
    provider: string
    baseURL: string
    apiKey: string
    model: string
    supportsVision?: boolean
  }): Promise<AIModelConfig | null> {
    const config: Partial<AIModelConfig> = {
      id: generateUUID(),
      name: data.name,
      provider: data.provider as AIModelConfig['provider'],
      baseURL: data.baseURL,
      apiKey: data.apiKey,
      model: data.model,
      temperature: 0.7,
      maxTokens: 4096,
      isActive: true,
      isDefault: true,
      supportsVision: data.supportsVision ?? false,
      config: {},
    }
    return await modelStore.create(config)
  }

  /**
   * 创建默认智能体。
   */
  async function createAgent(name: string, systemPrompt: string, model: string): Promise<void> {
    try {
      await invoke('agent:create', { name, systemPrompt, model })
    } catch {
      // IPC 失败时忽略（本地兜底）
    }
  }

  /**
   * 完成引导。
   */
  async function completeOnboarding(): Promise<void> {
    needsOnboarding.value = false
  }

  /**
   * 跳过引导。
   */
  async function skipOnboarding(): Promise<void> {
    needsOnboarding.value = false
  }

  /** 下一步 */
  function nextStep(): void {
    currentStep.value++
  }

  /** 上一步 */
  function prevStep(): void {
    if (currentStep.value > 0) currentStep.value--
  }

  return {
    needsOnboarding,
    currentStep,
    loading,
    checkOnboarding,
    createModel,
    createAgent,
    completeOnboarding,
    skipOnboarding,
    nextStep,
    prevStep,
  }
}

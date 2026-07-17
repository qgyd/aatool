import { computed, onMounted } from 'vue'
import { storeToRefs } from 'pinia'
import { useModelStore } from '@/stores/useModelStore'

export interface ModelOption {
  /** 模型库中的模型配置 id（作为选中值，保证唯一） */
  value: string
  /** 展示名称 */
  label: string
  /** 模型实际标识符，如 deepseek-chat */
  raw: string
  /** 服务商 */
  provider: string
}

/**
 * 模型库组合式函数。
 *
 * 智能体的「模型」必须来自模型库（useModelStore）。
 * - options: 供 el-select 使用的选项列表（仅包含启用中的模型）
 * - labelOf: 根据存储的模型 id 解析出模型库的友好名称（旧数据无对应时回退原值）
 */
export function useModelLibrary() {
  const modelStore = useModelStore()
  const { list } = storeToRefs(modelStore)

  // 智能体页面可能在进入前未加载过模型列表，这里确保加载一次
  onMounted(() => {
    if (list.value.length === 0) {
      modelStore.fetchList()
    }
  })

  const options = computed<ModelOption[]>(() =>
    list.value
      .filter(m => m.isActive)
      .map(m => ({
        value: m.id,
        label: m.name || m.model,
        raw: m.model,
        provider: m.provider,
      })),
  )

  function labelOf(modelId?: string): string {
    if (!modelId) return '未设置'
    const found = list.value.find(m => m.id === modelId)
    return found?.name || modelId
  }

  return { options, labelOf, list, ensureLoaded: modelStore.fetchList }
}

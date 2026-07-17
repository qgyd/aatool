<script setup lang="ts">
import type { Agent } from '@/types/agent'
import { useModelLibrary } from '@/composables/useModelLibrary'

defineProps<{
  agents: Agent[]
  modelValue?: string
}>()

defineEmits<{
  'update:modelValue': [value: string]
}>()

const { labelOf } = useModelLibrary()
</script>

<template>
  <el-select
    :model-value="modelValue"
    placeholder="选择智能体"
    clearable
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <el-option
      v-for="agent in agents"
      :key="agent.id"
      :label="agent.name"
      :value="agent.id"
    >
      <span>{{ agent.name }}</span>
      <el-tag size="small" class="agent-selector__tag">{{ labelOf(agent.model) }}</el-tag>
    </el-option>
  </el-select>
</template>

<style lang="scss" scoped>
.agent-selector__tag {
  margin-left: auto;
}
</style>

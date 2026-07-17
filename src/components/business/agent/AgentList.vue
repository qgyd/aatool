<script setup lang="ts">
import type { Agent } from '@/types/agent'
import AgentCard from './AgentCard.vue'

defineProps<{ items: Agent[]; loading?: boolean; listMode?: boolean }>()
const emit = defineEmits<{
  'item-click': [item: Agent]
  'item-edit': [item: Agent]
  'item-delete': [item: Agent]
}>()
</script>

<template>
  <div
    v-loading="loading"
    class="agent-list"
    :class="{ 'agent-list--list': listMode }"
  >
    <AgentCard
      v-for="item in items"
      :key="item.id"
      :item="item"
      @click="emit('item-click', item)"
      @edit="emit('item-edit', item)"
      @delete="emit('item-delete', item)"
    />
  </div>
</template>

<style lang="scss" scoped>
.agent-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: $spacing-md;
  min-height: 200px;

  &--list {
    grid-template-columns: 1fr;
  }
}
</style>

<script setup lang="ts">
import type { KnowledgeBase } from '@/types/knowledge'
import KnowledgeCard from './KnowledgeCard.vue'

defineProps<{ items: KnowledgeBase[]; loading?: boolean }>()
defineEmits<{ 'item-click': [item: KnowledgeBase] }>()
</script>

<template>
  <div v-loading="loading" class="knowledge-list">
    <KnowledgeCard
      v-for="item in items"
      :key="item.id"
      :item="item"
      @click="$emit('item-click', item)"
    />
  </div>
</template>

<style lang="scss" scoped>
.knowledge-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: $spacing-md;
  min-height: 200px;
}
</style>

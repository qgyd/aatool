<script setup lang="ts">
import type { KnowledgeBase } from '@/types/knowledge'
import AppCard from '@common/AppCard.vue'

defineProps<{ item: KnowledgeBase }>()
defineEmits<{ click: [] }>()
</script>

<template>
  <AppCard :title="item.name" :description="item.description" clickable @click="$emit('click')">
    <template #footer>
      <span class="knowledge-card__meta">{{ item.documentCount }} 个文档</span>
    </template>
  </AppCard>
</template>

<style lang="scss" scoped>
.knowledge-card__meta {
  font-size: $font-size-xs;
  color: var(--color-text-tertiary);
}
</style>

<script setup lang="ts">
import type { KnowledgeDocument } from '@/types/knowledge'
import AppDrawer from '@common/AppDrawer.vue'

defineProps<{ visible: boolean; document: KnowledgeDocument | null }>()
defineEmits<{ 'update:visible': [value: boolean] }>()
</script>

<template>
  <AppDrawer :visible="visible" title="文档详情" size="640px" @update:visible="$emit('update:visible', $event)">
    <div v-if="document" class="knowledge-detail">
      <h3>{{ document.title }}</h3>
      <div class="knowledge-detail__meta">
        <el-tag size="small">{{ document.fileType }}</el-tag>
        <span>{{ document.status }}</span>
      </div>
      <div class="knowledge-detail__content">{{ document.content }}</div>
    </div>
  </AppDrawer>
</template>

<style lang="scss" scoped>
.knowledge-detail {
  h3 { font-size: $font-size-lg; margin-bottom: $spacing-md; }
  &__meta { @include flex-center; gap: $spacing-sm; margin-bottom: $spacing-lg; }
  &__content { white-space: pre-wrap; line-height: $line-height-relaxed; }
}
</style>

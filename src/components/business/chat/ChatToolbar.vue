<script setup lang="ts">
defineProps<{
  showClear?: boolean
  showExport?: boolean
  showNewChat?: boolean
}>()

defineEmits<{
  clear: []
  export: []
  newChat: []
}>()
</script>

<template>
  <div class="chat-toolbar">
    <slot />
    <div class="chat-toolbar__actions">
      <el-button v-if="showNewChat" size="small" text :icon="'Plus'" @click="$emit('newChat')">新建</el-button>
      <el-button v-if="showExport" size="small" text :icon="'Download'" @click="$emit('export')">导出</el-button>
      <el-button v-if="showClear" size="small" text :icon="'Delete'" @click="$emit('clear')">清空</el-button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.chat-toolbar {
  @include flex-between;
  padding: $spacing-sm $spacing-md;
  border-bottom: 1px solid var(--color-border);

  &__actions {
    @include flex-center;
    gap: $spacing-xs;
  }
}
</style>

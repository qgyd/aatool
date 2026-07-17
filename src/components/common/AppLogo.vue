<script setup lang="ts">
defineProps<{
  collapsed?: boolean
  size?: number
}>()
</script>

<template>
  <div class="app-logo" :class="{ 'app-logo--collapsed': collapsed }">
    <el-icon :size="size || 28" color="#6366F1">
      <component :is="'Platform'" />
    </el-icon>
    <span v-if="!collapsed" class="app-logo__text">AI 智能平台</span>
  </div>
</template>

<style lang="scss" scoped>
.app-logo {
  @include flex-center;
  gap: $spacing-sm;

  &__text {
    font-size: $font-size-md;
    font-weight: $font-weight-semibold;
    color: var(--color-text-primary);
    white-space: nowrap;
  }
}
</style>

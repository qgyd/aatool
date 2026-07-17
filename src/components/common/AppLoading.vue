<script setup lang="ts">
defineProps<{
  type?: 'skeleton' | 'spin'
  rows?: number
  loading?: boolean
}>()
</script>

<template>
  <div v-if="type === 'spin'" class="app-loading app-loading--spin">
    <el-icon :size="32" class="app-loading__icon"><Loading /></el-icon>
  </div>
  <div v-else class="app-loading app-loading--skeleton">
    <el-skeleton :rows="rows || 3" animated />
  </div>
</template>

<style lang="scss" scoped>
.app-loading {
  padding: $spacing-xl 0;

  &--spin {
    @include flex-center;
  }

  &__icon {
    animation: spin 1s linear infinite;
  }
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
</style>

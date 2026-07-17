<script setup lang="ts">
defineProps<{
  description?: string
  imageSize?: number
}>()
</script>

<template>
  <div class="app-empty">
    <el-empty :description="description || '暂无数据'" :image-size="imageSize || 120" />
  </div>
</template>

<style lang="scss" scoped>
.app-empty {
  @include flex-center;
  padding: $spacing-3xl 0;
}
</style>

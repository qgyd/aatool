<script setup lang="ts">
defineProps<{
  total: number
  page: number
  pageSize: number
  layout?: string
  small?: boolean
}>()

const emit = defineEmits<{
  change: [page: number, pageSize: number]
}>()
</script>

<template>
  <div class="app-pagination" v-if="total > 0">
    <el-pagination
      :current-page="page"
      :page-size="pageSize"
      :total="total"
      :page-sizes="[10, 20, 50, 100]"
      :layout="layout || 'total, sizes, prev, pager, next'"
      :small="small"
      background
      @current-change="emit('change', $event, pageSize)"
      @size-change="emit('change', page, $event)"
    />
  </div>
</template>

<style lang="scss" scoped>
.app-pagination {
  @include flex-center;
  padding: $spacing-md 0;
}
</style>

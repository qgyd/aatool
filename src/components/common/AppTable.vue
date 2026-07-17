<script setup lang="ts" generic="T extends Record<string, unknown>">
import type { TableColumnCtx } from 'element-plus'

defineProps<{
  columns: TableColumnCtx<T>[]
  data: T[]
  loading?: boolean
  emptyText?: string
  rowKey?: string
  showSelection?: boolean
  border?: boolean
}>()

const emit = defineEmits<{
  'selection-change': [rows: T[]]
  'row-click': [row: T]
}>()
</script>

<template>
  <div class="app-table" v-loading="loading">
    <el-table
      :data="data"
      :row-key="rowKey"
      :border="border ?? true"
      stripe
      @selection-change="emit('selection-change', $event as T[])"
      @row-click="emit('row-click', $event as T)"
    >
      <el-table-column
        v-if="showSelection"
        type="selection"
        width="48"
      />
      <el-table-column
        v-for="col in columns"
        :key="String(col.prop || col.label)"
        v-bind="col"
      />
    </el-table>
    <el-empty
      v-if="!loading && data.length === 0"
      :description="emptyText || '暂无数据'"
      :image-size="80"
    />
  </div>
</template>

<style lang="scss" scoped>
.app-table {
  min-height: 200px;
}
</style>

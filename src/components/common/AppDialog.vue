<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    visible: boolean
    title?: string
    width?: string | number
    confirmLoading?: boolean
    showFooter?: boolean
  }>(),
  {
    showFooter: true,
  },
)

const emit = defineEmits<{
  'update:visible': [value: boolean]
  confirm: []
  cancel: []
}>()
</script>

<template>
  <el-dialog
    :model-value="visible"
    :title="title"
    :width="width || '520px'"
    :close-on-click-modal="false"
    destroy-on-close
    @update:model-value="emit('update:visible', $event)"
  >
    <slot />
    <div v-if="showFooter" class="app-dialog__footer">
      <slot name="footer">
        <el-button @click="emit('cancel'); emit('update:visible', false)">取消</el-button>
        <el-button type="primary" :loading="confirmLoading" @click="emit('confirm')">确定</el-button>
      </slot>
    </div>
  </el-dialog>
</template>

<style lang="scss" scoped>
.app-dialog__footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>

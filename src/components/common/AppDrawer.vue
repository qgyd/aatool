<script setup lang="ts">
defineProps<{
  visible: boolean
  title?: string
  size?: string | number
  direction?: 'ltr' | 'rtl' | 'ttb' | 'btt'
}>()

const emit = defineEmits<{
  'update:visible': [value: boolean]
}>()
</script>

<template>
  <el-drawer
    :model-value="visible"
    :title="title"
    :size="size || '480px'"
    :direction="direction || 'rtl'"
    destroy-on-close
    @update:model-value="emit('update:visible', $event)"
  >
    <slot />
  </el-drawer>
</template>

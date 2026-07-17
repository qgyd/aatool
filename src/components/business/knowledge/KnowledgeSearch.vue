<script setup lang="ts">
const model = defineModel<string>('modelValue', { default: '' })
defineProps<{ placeholder?: string }>()
</script>

<template>
  <el-input
    v-model="model"
    :placeholder="placeholder || '搜索知识库...'"
    :prefix-icon="'Search'"
    clearable
  />
</template>

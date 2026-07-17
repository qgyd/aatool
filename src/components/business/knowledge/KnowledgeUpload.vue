<script setup lang="ts">
import AppUpload from '@common/AppUpload.vue'

defineProps<{ disabled?: boolean }>()
const emit = defineEmits<{ 'file-change': [files: File[]] }>()
</script>

<template>
  <AppUpload
    accept=".pdf,.txt,.md,.docx,.html"
    :multiple="true"
    :max-size="50"
    :disabled="disabled"
    drag
    @file-change="emit('file-change', $event)"
  />
</template>

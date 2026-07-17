<script setup lang="ts">
defineProps<{
  model: Record<string, unknown>
  rules?: Record<string, unknown>
  labelWidth?: string | number
  disabled?: boolean
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: []
  reset: []
}>()
</script>

<template>
  <el-form
    :model="model"
    :rules="rules"
    :label-width="labelWidth || '100px'"
    :disabled="disabled"
    v-loading="loading"
    class="app-form"
  >
    <slot />
    <el-form-item v-if="$slots.actions !== undefined">
      <slot name="actions">
        <el-button @click="emit('reset')">重置</el-button>
        <el-button type="primary" @click="emit('submit')">提交</el-button>
      </slot>
    </el-form-item>
  </el-form>
</template>

<style lang="scss" scoped>
.app-form {
  max-width: 720px;
}
</style>

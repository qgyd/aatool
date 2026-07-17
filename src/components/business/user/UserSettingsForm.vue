<script setup lang="ts">
import { reactive } from 'vue'
import type { Theme } from '@/types/theme'
import { useTheme } from '@/hooks/useTheme'
import AppForm from '@common/AppForm.vue'

const { theme, setTheme } = useTheme()

const form = reactive({
  theme: theme.value as Theme,
  fontSize: 'medium' as string,
})

const emit = defineEmits<{
  save: [data: typeof form]
}>()

function handleSubmit() {
  setTheme(form.theme)
  emit('save', { ...form })
}
</script>

<template>
  <AppForm :model="form as Record<string, unknown>" label-width="80px" @submit="handleSubmit">
    <el-form-item label="主题">
      <el-radio-group v-model="form.theme">
        <el-radio-button value="light">浅色</el-radio-button>
        <el-radio-button value="dark">深色</el-radio-button>
        <el-radio-button value="system">跟随系统</el-radio-button>
      </el-radio-group>
    </el-form-item>

    <el-form-item label="字体大小">
      <el-radio-group v-model="form.fontSize">
        <el-radio-button value="small">小</el-radio-button>
        <el-radio-button value="medium">中</el-radio-button>
        <el-radio-button value="large">大</el-radio-button>
      </el-radio-group>
    </el-form-item>

    <template #actions>
      <el-button type="primary" @click="handleSubmit">保存设置</el-button>
    </template>
  </AppForm>
</template>

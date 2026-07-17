<script setup lang="ts">
import { ref, reactive } from 'vue'
import { useOnboarding } from '@/composables/useOnboarding'
import { PROVIDER_OPTIONS } from '@/types/model'
import type { AIProvider } from '@/types/model'

const emit = defineEmits<{
  'next': []
  'prev': []
  'complete': []
}>()

const { createModel } = useOnboarding()

const form = reactive({
  name: '',
  provider: 'deepseek' as AIProvider,
  baseURL: 'https://api.deepseek.com',
  apiKey: '',
  model: 'deepseek-chat',
  supportsVision: false,
})

const saving = ref(false)

function handleProviderChange(value: AIProvider) {
  const option = PROVIDER_OPTIONS.find(o => o.value === value)
  if (option) {
    form.baseURL = option.defaultURL
    form.model = option.defaultModel
  }
}

async function handleSave() {
  if (!form.apiKey.trim()) {
    return
  }
  saving.value = true
  try {
    await createModel({
      name: form.name || form.provider,
      provider: form.provider,
      baseURL: form.baseURL,
      apiKey: form.apiKey,
      model: form.model,
      supportsVision: form.supportsVision,
    })
    emit('next')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="onboarding-step-model">
    <p class="onboarding-step-model__desc">配置 AI 模型，用于对话和智能体调用。</p>
    <el-form :model="form" label-width="100px" label-position="top">
      <el-form-item label="服务商">
        <el-select v-model="form.provider" @change="handleProviderChange" style="width: 100%">
          <el-option v-for="opt in PROVIDER_OPTIONS" :key="opt.value" :label="opt.label" :value="opt.value" />
        </el-select>
      </el-form-item>
      <el-form-item label="名称">
        <el-input v-model="form.name" placeholder="如：我的 DeepSeek" />
      </el-form-item>
      <el-form-item label="API Base URL">
        <el-input v-model="form.baseURL" placeholder="https://api.deepseek.com" />
      </el-form-item>
      <el-form-item label="模型 ID">
        <el-input v-model="form.model" placeholder="deepseek-chat" />
      </el-form-item>
      <el-form-item label="API Key">
        <el-input v-model="form.apiKey" type="password" show-password placeholder="sk-..." />
      </el-form-item>
      <el-form-item>
        <el-switch v-model="form.supportsVision" active-text="支持图片输入" />
      </el-form-item>
    </el-form>
    <div class="onboarding-step-model__hint">
      <el-icon><WarningFilled /></el-icon>
      <span>API Key 将通过系统加密安全存储，不会明文保存。</span>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.onboarding-step-model {
  &__desc {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
    margin-bottom: $spacing-md;
  }

  &__hint {
    @include flex-center;
    justify-content: flex-start;
    gap: $spacing-xs;
    padding: $spacing-sm;
    background-color: var(--color-bg-tertiary);
    border-radius: $radius-base;
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
  }
}
</style>

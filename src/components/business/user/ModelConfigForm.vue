<script setup lang="ts">
import { reactive, watch, computed } from 'vue'
import type { AIModelConfig, AIProvider } from '@/types/model'
import { PROVIDER_OPTIONS } from '@/types/model'
import AppForm from '@common/AppForm.vue'

const props = defineProps<{
  model?: AIModelConfig | null
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [data: Partial<AIModelConfig>]
  cancel: []
}>()

const form = reactive({
  name: '',
  provider: 'deepseek' as AIProvider,
  baseURL: '',
  apiKey: '',
  model: '',
  temperature: 0.7,
  maxTokens: 4096,
})

const isCustom = computed(() => form.provider === 'custom')

// 初始化：新建时自动填充默认提供商信息
if (!props.model) {
  onProviderChange('deepseek')
}

watch(() => props.model, (m) => {
  if (m) {
    form.name = m.name
    form.provider = m.provider
    form.baseURL = m.baseURL
    form.apiKey = m.apiKey
    form.model = m.model
    form.temperature = m.temperature
    form.maxTokens = m.maxTokens
  } else {
    form.name = ''
    form.provider = 'deepseek'
    form.apiKey = ''
    form.temperature = 0.7
    form.maxTokens = 4096
    onProviderChange('deepseek')
  }
}, { immediate: true })

function onProviderChange(p: AIProvider) {
  form.provider = p
  const opt = PROVIDER_OPTIONS.find(o => o.value === p)
  if (opt && p !== 'custom') {
    form.baseURL = opt.defaultURL
    form.model = opt.defaultModel
  } else if (p === 'custom') {
    form.baseURL = ''
    form.model = ''
  }
}

function handleSubmit() {
  const data = { ...form }
  // name 为空时自动填充：优先用 provider 的中文标签，其次用 model 标识
  if (!data.name || !data.name.trim()) {
    const opt = PROVIDER_OPTIONS.find(o => o.value === data.provider)
    data.name = opt?.label || data.model || data.provider
  }
  emit('submit', data)
}
</script>

<template>
  <AppForm :model="form as Record<string, unknown>" :loading="loading" label-width="100px" @submit="handleSubmit" @reset="$emit('cancel')">
    <el-form-item label="模型名称" required>
      <el-input v-model="form.name" placeholder="例如：我的 DeepSeek" />
    </el-form-item>

    <el-form-item label="模型提供商" required>
      <el-select v-model="form.provider" style="width:100%" @change="onProviderChange">
        <el-option
          v-for="opt in PROVIDER_OPTIONS"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
        />
      </el-select>
      <div v-if="!isCustom" class="model-form__hint model-form__hint--auto">
        已自动匹配，可手动修改
      </div>
      <div v-else class="model-form__hint">
        自定义模式，请手动填写以下信息
      </div>
    </el-form-item>

    <el-form-item label="API 地址" required>
      <el-input
        v-model="form.baseURL"
        placeholder="https://your-api.com/v1"
      />
      <div v-if="!isCustom" class="model-form__hint model-form__hint--auto">已自动匹配，可手动修改</div>
      <div v-else class="model-form__hint">需要兼容 OpenAI 接口格式</div>
    </el-form-item>

    <el-form-item label="API Key" required>
      <el-input
        v-model="form.apiKey"
        type="password"
        show-password
        placeholder="sk-..."
      />
      <div class="model-form__hint model-form__hint--warn">API Key 仅存储在本地，不会上传</div>
    </el-form-item>

    <el-form-item label="模型标识" required>
      <el-input
        v-model="form.model"
        placeholder="model-name"
      />
      <div v-if="!isCustom" class="model-form__hint model-form__hint--auto">已自动匹配，可手动修改</div>
      <div v-else class="model-form__hint">调用 API 时使用的 model 参数</div>
    </el-form-item>

    <el-form-item label="温度">
      <el-slider v-model="form.temperature" :min="0" :max="2" :step="0.1" show-input />
    </el-form-item>

    <el-form-item label="最大 Token">
      <el-input-number v-model="form.maxTokens" :min="256" :max="128000" :step="256" />
    </el-form-item>

    <template #actions>
      <el-button @click="$emit('cancel')">取消</el-button>
      <el-button type="primary" :loading="loading" @click="handleSubmit">
        {{ model ? '保存' : '添加模型' }}
      </el-button>
    </template>
  </AppForm>
</template>

<style lang="scss" scoped>
.model-form__hint {
  font-size: $font-size-xs;
  color: var(--color-text-tertiary);
  margin-top: 2px;

  &--auto {
    color: $color-success;
  }

  &--warn {
    color: $color-warning;
  }
}
</style>

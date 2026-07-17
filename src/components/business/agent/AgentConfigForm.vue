<script setup lang="ts">
import { reactive, watch } from 'vue'
import type { Agent } from '@/types/agent'
import type { UploadFile } from 'element-plus'
import AppForm from '@common/AppForm.vue'
import { useModelLibrary } from '@/composables/useModelLibrary'

const props = defineProps<{
  agent?: Partial<Agent>
  loading?: boolean
}>()

const emit = defineEmits<{
  submit: [data: Partial<Agent>]
  cancel: []
}>()

const { options } = useModelLibrary()

const form = reactive<Partial<Agent>>({
  name: props.agent?.name ?? '',
  description: props.agent?.description ?? '',
  model: props.agent?.model ?? '',
  avatar: props.agent?.avatar ?? '',
  systemPrompt: props.agent?.systemPrompt ?? '',
  temperature: props.agent?.temperature ?? 0.7,
  maxTokens: props.agent?.maxTokens ?? 4096,
})

watch(
  () => props.agent,
  (a) => {
    if (!a) return
    form.name = a.name ?? ''
    form.description = a.description ?? ''
    form.model = a.model ?? ''
    form.avatar = a.avatar ?? ''
    form.systemPrompt = a.systemPrompt ?? ''
    form.temperature = a.temperature ?? 0.7
    form.maxTokens = a.maxTokens ?? 4096
  },
  { deep: true },
)

function onAvatarChange(uploadFile: UploadFile) {
  const raw = uploadFile.raw
  if (!raw) return
  const reader = new FileReader()
  reader.onload = () => {
    form.avatar = reader.result as string
  }
  reader.readAsDataURL(raw)
}

function handleSubmit() {
  emit('submit', { ...form })
}
</script>

<template>
  <AppForm
    :model="form as Record<string, unknown>"
    :loading="loading"
    @submit="handleSubmit"
    @reset="$emit('cancel')"
  >
    <el-form-item label="头像" prop="avatar">
      <div class="agent-config__avatar">
        <el-upload
          class="agent-config__uploader"
          accept="image/*"
          :auto-upload="false"
          :show-file-list="false"
          :on-change="onAvatarChange"
        >
          <img v-if="form.avatar" :src="form.avatar" class="agent-config__avatar-img" />
          <div v-else class="agent-config__avatar-ph">
            {{ form.name ? form.name.charAt(0).toUpperCase() : '+' }}
          </div>
        </el-upload>
        <el-button v-if="form.avatar" text size="small" type="danger" @click="form.avatar = ''">移除</el-button>
      </div>
    </el-form-item>

    <el-form-item label="名称" prop="name">
      <el-input v-model="form.name" placeholder="智能体名称" />
    </el-form-item>

    <el-form-item label="简介" prop="description">
      <el-input v-model="form.description" type="textarea" :rows="3" placeholder="描述智能体的功能" />
    </el-form-item>

    <el-form-item label="模型" prop="model">
      <el-select v-model="form.model" class="agent-config__select" placeholder="从模型库中选择">
        <el-option
          v-for="opt in options"
          :key="opt.value"
          :label="opt.label"
          :value="opt.value"
        >
          <span>{{ opt.label }}</span>
          <span class="agent-config__opt-raw">{{ opt.raw }}</span>
        </el-option>
      </el-select>
      <p v-if="options.length === 0" class="agent-config__hint">
        模型库为空，请先在「设置 → 模型」中添加模型。
      </p>
    </el-form-item>

    <el-form-item label="系统提示词" prop="systemPrompt">
      <el-input v-model="form.systemPrompt" type="textarea" :rows="4" placeholder="设定智能体的角色和行为" />
    </el-form-item>

    <el-form-item label="温度" prop="temperature">
      <el-slider v-model="form.temperature" :min="0" :max="2" :step="0.1" show-input />
    </el-form-item>

    <el-form-item label="最大 Token" prop="maxTokens">
      <el-input-number v-model="form.maxTokens" :min="256" :max="128000" :step="256" />
    </el-form-item>
  </AppForm>
</template>

<style lang="scss" scoped>
.agent-config {
  &__select { width: 100%; }

  &__avatar {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
  }

  &__uploader :deep(.el-upload) {
    border: 1px dashed var(--color-border);
    border-radius: 50%;
    overflow: hidden;
    cursor: pointer;
    transition: border-color 0.2s;
    &:hover { border-color: $color-primary; }
  }

  &__avatar-img,
  &__avatar-ph {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    display: block;
    object-fit: cover;
  }

  &__avatar-ph {
    @include flex-center;
    background: var(--color-bg-tertiary);
    color: var(--color-text-tertiary);
    font-size: 22px;
    font-weight: $font-weight-semibold;
  }

  &__opt-raw {
    color: var(--color-text-tertiary);
    font-size: $font-size-xs;
    margin-left: $spacing-sm;
  }

  &__hint {
    margin: $spacing-xs 0 0;
    color: #f56c6c;
    font-size: $font-size-sm;
  }
}
</style>

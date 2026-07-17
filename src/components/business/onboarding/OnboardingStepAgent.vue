<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useOnboarding } from '@/composables/useOnboarding'

const emit = defineEmits<{
  'next': []
  'prev': []
  'complete': []
}>()

const { createAgent } = useOnboarding()

const form = reactive({
  name: '默认助手',
  model: 'deepseek-chat',
  systemPrompt: '你是一个有用的AI助手，请用中文回答用户的问题。',
})

const saving = ref(false)

async function handleNext() {
  saving.value = true
  try {
    await createAgent(form.name, form.systemPrompt, form.model)
    emit('next')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="onboarding-step-agent">
    <p class="onboarding-step-agent__desc">创建一个默认智能体，可后续修改。</p>
    <el-form :model="form" label-width="100px" label-position="top">
      <el-form-item label="智能体名称">
        <el-input v-model="form.name" placeholder="如：默认助手" />
      </el-form-item>
      <el-form-item label="模型">
        <el-input v-model="form.model" placeholder="deepseek-chat" />
      </el-form-item>
      <el-form-item label="系统提示词">
        <el-input
          v-model="form.systemPrompt"
          type="textarea"
          :rows="4"
          placeholder="你是一个有用的AI助手..."
        />
      </el-form-item>
    </el-form>
  </div>
</template>

<style lang="scss" scoped>
.onboarding-step-agent {
  &__desc {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
    margin-bottom: $spacing-md;
  }
}
</style>

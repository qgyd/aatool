<script setup lang="ts">
import { ref } from 'vue'
import OnboardingStepModel from './OnboardingStepModel.vue'
import OnboardingStepAgent from './OnboardingStepAgent.vue'
import OnboardingStepChat from './OnboardingStepChat.vue'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'complete': []
  'skip': []
}>()

const currentStep = ref(0)

const steps = [
  { title: '配置模型', icon: 'Cpu', component: OnboardingStepModel },
  { title: '创建智能体', icon: 'UserFilled', component: OnboardingStepAgent },
  { title: '开始对话', icon: 'ChatDotRound', component: OnboardingStepChat },
]

function handleNext() {
  if (currentStep.value < steps.length - 1) {
    currentStep.value++
  } else {
    emit('complete')
    emit('update:modelValue', false)
  }
}

function handlePrev() {
  if (currentStep.value > 0) currentStep.value--
}

function handleSkip() {
  emit('skip')
  emit('update:modelValue', false)
}

function handleComplete() {
  emit('complete')
  emit('update:modelValue', false)
}
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    width="640px"
    class="onboarding-wizard"
    align-center
  >
    <template #header>
      <div class="onboarding-wizard__header">
        <h2>欢迎使用 AI 智能平台</h2>
        <p>完成 3 步设置，即可开始使用</p>
      </div>
    </template>

    <!-- 步骤指示器 -->
    <el-steps :active="currentStep" align-center class="onboarding-wizard__steps">
      <el-step v-for="(step, index) in steps" :key="index" :title="step.title" :icon="step.icon" />
    </el-steps>

    <!-- 步骤内容 -->
    <div class="onboarding-wizard__body">
      <component
        :is="steps[currentStep].component"
        v-if="currentStep < steps.length"
        @next="handleNext"
        @prev="handlePrev"
        @complete="handleComplete"
      />
    </div>

    <!-- 底部操作 -->
    <template #footer>
      <div class="onboarding-wizard__footer">
        <el-button text @click="handleSkip">跳过引导</el-button>
        <div>
          <el-button v-if="currentStep > 0" @click="handlePrev">上一步</el-button>
          <el-button v-if="currentStep < steps.length - 1" type="primary" @click="handleNext">下一步</el-button>
        </div>
      </div>
    </template>
  </el-dialog>
</template>

<style lang="scss" scoped>
.onboarding-wizard {
  &__header {
    text-align: center;
    margin-bottom: $spacing-md;

    h2 {
      font-size: $font-size-xl;
      font-weight: $font-weight-semibold;
      color: var(--color-text-primary);
      margin-bottom: $spacing-xs;
    }

    p {
      font-size: $font-size-sm;
      color: var(--color-text-tertiary);
    }
  }

  &__steps {
    margin-bottom: $spacing-lg;
  }

  &__body {
    min-height: 280px;
  }

  &__footer {
    @include flex-between;

    > div {
      @include flex-center;
      gap: $spacing-sm;
    }
  }
}
</style>

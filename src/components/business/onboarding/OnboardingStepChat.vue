<script setup lang="ts">
const emit = defineEmits<{
  'next': []
  'prev': []
  'complete': []
}>()

const features = [
  { icon: 'ChatDotRound', title: '智能对话', desc: '支持流式回复、思考链展示、上下文记忆' },
  { icon: 'Reading', title: '知识库', desc: '上传文档自动分块、向量检索、RAG 增强' },
  { icon: 'Cpu', title: '智能体', desc: '自定义人设、系统提示词、模型选择' },
  { icon: 'Picture', title: '多模态', desc: '支持图片粘贴、拖拽上传、视觉理解' },
]

function handleComplete() {
  emit('complete')
}
</script>

<template>
  <div class="onboarding-step-chat">
    <p class="onboarding-step-chat__desc">一切就绪！下面是你可以使用的核心功能。</p>
    <div class="onboarding-step-chat__features">
      <div v-for="(feature, index) in features" :key="index" class="onboarding-step-chat__feature">
        <el-icon :size="28" class="onboarding-step-chat__feature-icon"><component :is="feature.icon" /></el-icon>
        <h4>{{ feature.title }}</h4>
        <p>{{ feature.desc }}</p>
      </div>
    </div>
    <div class="onboarding-step-chat__cta">
      <el-button type="primary" size="large" @click="handleComplete">开始使用</el-button>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.onboarding-step-chat {
  text-align: center;

  &__desc {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
    margin-bottom: $spacing-lg;
  }

  &__features {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: $spacing-md;
    margin-bottom: $spacing-lg;
  }

  &__feature {
    padding: $spacing-md;
    border: 1px solid var(--color-border-light);
    border-radius: $radius-base;
    text-align: center;

    &-icon {
      color: $color-primary;
      margin-bottom: $spacing-sm;
    }

    h4 {
      font-size: $font-size-sm;
      font-weight: $font-weight-semibold;
      color: var(--color-text-primary);
      margin-bottom: $spacing-xs;
    }

    p {
      font-size: $font-size-xs;
      color: var(--color-text-tertiary);
    }
  }

  &__cta {
    margin-top: $spacing-md;
  }
}
</style>

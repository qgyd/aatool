<script setup lang="ts">
import type { AIModelConfig } from '@/types/model'
import { PROVIDER_OPTIONS } from '@/types/model'
import AppCard from '@common/AppCard.vue'

const props = defineProps<{
  model: AIModelConfig
}>()

const emit = defineEmits<{
  edit: [id: string]
  delete: [id: string]
  'set-default': [id: string]
  'toggle-active': [id: string]
}>()

const providerLabel = PROVIDER_OPTIONS.find(p => p.value === props.model.provider)?.label || props.model.provider
</script>

<template>
  <AppCard class="model-card" :class="{ 'model-card--default': model.isDefault, 'model-card--inactive': !model.isActive }">
    <!-- 顶部操作栏 -->
    <div class="model-card__topbar">
      <el-tag v-if="model.isDefault" size="small" type="success">默认</el-tag>
      <el-tag v-else-if="!model.isActive" size="small" type="danger">已禁用</el-tag>
      <span v-else class="model-card__spacer" />
      <div class="model-card__top-actions">
        <el-button size="small" :icon="'Edit'" @click.stop="$emit('edit', model.id)">编辑</el-button>
        <el-button size="small" type="danger" :icon="'Delete'" @click.stop="$emit('delete', model.id)">删除</el-button>
      </div>
    </div>

    <!-- 模型信息 -->
    <div class="model-card__body">
      <h4>{{ model.name }}</h4>
      <div class="model-card__tags">
        <el-tag size="small" type="primary">{{ providerLabel }}</el-tag>
        <el-tag size="small">{{ model.model }}</el-tag>
      </div>
    </div>

    <!-- 启用/禁用 -->
    <div class="model-card__toggle">
      <span class="model-card__toggle-label">状态</span>
      <el-switch
        :model-value="model.isActive"
        active-text="启用"
        inactive-text="禁用"
        inline-prompt
        @click.stop
        @change="$emit('toggle-active', model.id)"
      />
    </div>

    <!-- 参数 -->
    <div class="model-card__params">
      <span>温度: {{ model.temperature }}</span>
      <span>最大Token: {{ model.maxTokens }}</span>
    </div>

    <!-- 底部：设为默认 -->
    <div v-if="!model.isDefault" class="model-card__footer">
      <el-button size="small" text :icon="'Star'" @click.stop="$emit('set-default', model.id)">
        设为默认模型
      </el-button>
    </div>
  </AppCard>
</template>

<style lang="scss" scoped>
.model-card {
  width: 300px;
  max-width: 100%;
  flex-shrink: 0;

  &--default {
    border-color: $color-primary;
    border-width: 2px;
  }

  &--inactive {
    opacity: 0.55;
  }

  &__topbar {
    @include flex-between;
    margin-bottom: $spacing-sm;
  }

  &__spacer {
    flex: 1;
  }

  &__top-actions {
    display: flex;
    gap: 4px;
  }

  &__body {
    margin-bottom: $spacing-sm;

    h4 {
      font-size: $font-size-md;
      font-weight: $font-weight-semibold;
      margin-bottom: 6px;
      @include text-ellipsis;
    }
  }

  &__tags {
    display: flex;
    gap: 4px;
    flex-wrap: wrap;
  }

  &__toggle {
    @include flex-center;
    justify-content: flex-start;
    gap: $spacing-sm;
    padding: $spacing-xs $spacing-sm;
    margin-bottom: $spacing-sm;
    background-color: var(--color-bg-tertiary);
    border-radius: $radius-sm;
    font-size: $font-size-sm;

    &-label {
      font-weight: $font-weight-medium;
      color: var(--color-text-secondary);
      min-width: 32px;
    }
  }

  &__params {
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
    display: flex;
    gap: $spacing-md;
  }

  &__footer {
    margin-top: $spacing-sm;
    padding-top: $spacing-sm;
    border-top: 1px solid var(--color-border-light);
  }
}
</style>

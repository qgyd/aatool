<script setup lang="ts">
import type { Agent } from '@/types/agent'
import { Edit, Delete } from '@element-plus/icons-vue'
import AppCard from '@common/AppCard.vue'
import AgentAvatar from './AgentAvatar.vue'
import { useModelLibrary } from '@/composables/useModelLibrary'

const props = defineProps<{ item: Agent }>()
const emit = defineEmits<{
  click: []
  edit: [item: Agent]
  delete: [item: Agent]
}>()

const { labelOf } = useModelLibrary()

function handleEdit() {
  emit('edit', props.item)
}

function handleDelete() {
  emit('delete', props.item)
}
</script>

<template>
  <AppCard clickable @click="emit('click')">
    <template #header>
      <div class="agent-card__head">
        <AgentAvatar :src="item.avatar" :name="item.name" :size="44" />
        <div class="agent-card__meta">
          <h4 class="agent-card__name">{{ item.name }}</h4>
          <span class="agent-card__model">{{ labelOf(item.model) }}</span>
        </div>
      </div>
    </template>

    <p class="agent-card__desc">{{ item.description || '暂无简介' }}</p>



    <template #footer>
      <div class="footTool">
      <slot name="footer" >
        <el-tooltip content="编辑" placement="top">
        <button class="agent-card__action-btn" @click.stop="handleEdit">
          <el-icon :size="16"><Edit /></el-icon>
        </button>
      </el-tooltip>
      <el-tooltip content="删除" placement="top">
        <button
          class="agent-card__action-btn agent-card__action-btn--danger"
          @click.stop="handleDelete"
        >
          <el-icon :size="16"><Delete /></el-icon>
        </button>
      </el-tooltip>
      </slot>
      </div>
    </template>
  </AppCard>
</template>

<style lang="scss" scoped>
.agent-card {
  &__head {
    display: flex;
    align-items: center;
    gap: $spacing-sm;
  }

  &__meta {
    min-width: 0;
  }

  &__name {
    font-size: $font-size-md;
    font-weight: $font-weight-semibold;
    color: var(--color-text-primary);
    @include text-ellipsis(1);
  }

  &__model {
    font-size: $font-size-xs;
    color: var(--color-text-tertiary);
    @include text-ellipsis(1);
  }

  &__desc {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
    @include text-ellipsis(2);
    margin: 0;
  }

  &__actions {
    display: flex;
    gap: 8px;
    padding-top: 10px;
    margin-top: 10px;
    border-top: 1px solid var(--color-border-light);
  }

  &__action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    border: none;
    border-radius: $radius-sm;
    background: transparent;
    color: var(--color-text-secondary);
    cursor: pointer;
    transition: background 0.15s ease, color 0.15s ease;
    padding: 0;

    &:hover {
      background: var(--color-bg-tertiary);
      color: $color-primary;
    }

    &:focus-visible {
      outline: 2px solid $color-primary;
      outline-offset: -2px;
    }

    &--danger:hover {
      background: rgba(239, 68, 68, 0.08);
      color: #ef4444;
    }
  }
}
.footTool {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}
</style>

<script setup lang="ts">
import type { ChatSession } from '@/types/chat'
import { useContextMenu } from '@/hooks/useContextMenu'
import type { ContextMenuItem } from '@common/AppContextMenu.vue'
import AppContextMenu from '@common/AppContextMenu.vue'
import { Edit, Top, Delete } from '@element-plus/icons-vue'

const props = defineProps<{
  session: ChatSession
  active?: boolean
}>()

const emit = defineEmits<{
  click: []
  rename: [title: string]
  delete: []
  togglePin: []
}>()

const { visible, position, open, close } = useContextMenu()

const menuItems: ContextMenuItem[] = [
  { label: '重命名', icon: 'Edit', action: () => emit('rename', props.session.title) },
  { label: props.session.isPinned ? '取消置顶' : '置顶', icon: 'Top', action: () => emit('togglePin') },
  { divided: true, label: '删除', icon: 'Delete', danger: true, action: () => emit('delete') },
]

function handleContextMenu(e: MouseEvent) {
  open(e)
}

function handleRenameClick(e: MouseEvent) {
  e.stopPropagation()
  emit('rename', props.session.title)
}

function handleTogglePinClick(e: MouseEvent) {
  e.stopPropagation()
  emit('togglePin')
}

function handleDeleteClick(e: MouseEvent) {
  e.stopPropagation()
  emit('delete')
}
</script>

<template>
  <div
    class="chat-session-item"
    :class="{ 'chat-session-item--active': active }"
    @click="$emit('click')"
    @contextmenu="handleContextMenu"
  >
    <span class="chat-session-item__title">{{ session.title }}</span>
    <div class="chat-session-item__actions">
      <el-tooltip content="重命名" placement="left">
        <button class="chat-session-item__action-btn" @click="handleRenameClick">
          <el-icon :size="14"><Edit /></el-icon>
        </button>
      </el-tooltip>
      <el-tooltip :content="session.isPinned ? '取消置顶' : '置顶'" placement="left">
        <button class="chat-session-item__action-btn" @click="handleTogglePinClick">
          <el-icon :size="14"><Top /></el-icon>
        </button>
      </el-tooltip>
      <el-tooltip content="删除" placement="left">
        <button class="chat-session-item__action-btn chat-session-item__action-btn--danger" @click="handleDeleteClick">
          <el-icon :size="14"><Delete /></el-icon>
        </button>
      </el-tooltip>
    </div>
  </div>
  <AppContextMenu :items="menuItems" :position="position" :visible="visible" @close="close" />
</template>

<style lang="scss" scoped>
.chat-session-item {
  @include flex-between;
  padding: $spacing-sm $spacing-md;
  border-radius: $radius-base;
  cursor: pointer;
  transition: background-color 0.15s;
  position: relative;

  &:hover { background-color: var(--color-surface-hover); }
  &--active { background-color: rgba($color-primary, 0.1); color: $color-primary; }

  &__title {
    @include text-ellipsis;
    font-size: $font-size-sm;
    flex: 1;
    min-width: 0;
  }

  &__actions {
    display: flex;
    gap: 1px;
    opacity: 0;
    transition: opacity 0.12s;
    margin-left: auto;
  }

  &:hover &__actions {
    opacity: 1;
  }

  &__action-btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--color-text-tertiary);
    cursor: pointer;
    transition: color 0.12s, background 0.12s;

    &:hover {
      color: $color-primary;
      background: rgba($color-primary, 0.08);
    }

    &--danger:hover {
      color: #ef4444;
      background: rgba(#ef4444, 0.08);
    }
  }
}
</style>

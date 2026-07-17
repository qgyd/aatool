<script setup lang="ts">
import { computed } from 'vue'

export interface ContextMenuItem {
  label: string
  icon?: string
  divided?: boolean
  disabled?: boolean
  danger?: boolean
  action: () => void
}

const props = defineProps<{
  items: ContextMenuItem[]
  position: { x: number; y: number }
  visible: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const style = computed(() => {
  const { innerWidth, innerHeight } = window
  const menuWidth = 180
  const menuHeight = props.items.length * 36 + 8

  let left = props.position.x
  let top = props.position.y

  if (left + menuWidth > innerWidth) left = innerWidth - menuWidth - 8
  if (top + menuHeight > innerHeight) top = innerHeight - menuHeight - 8

  return { left: `${left}px`, top: `${top}px` }
})

function handleClick(item: ContextMenuItem) {
  if (item.disabled) return
  item.action()
  emit('close')
}

function handleMouseDown(e: MouseEvent) {
  e.preventDefault()
}
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="app-contextmenu-overlay" @click="emit('close')" @contextmenu.prevent="emit('close')" />
    <div
      v-if="visible"
      class="app-contextmenu"
      :style="style"
      @mousedown="handleMouseDown"
    >
      <template v-for="(item, i) in items" :key="i">
        <div v-if="item.divided" class="app-contextmenu__divider" />
        <div
          class="app-contextmenu__item"
          :class="{
            'app-contextmenu__item--disabled': item.disabled,
            'app-contextmenu__item--danger': item.danger,
          }"
          @click="handleClick(item)"
        >
          <el-icon v-if="item.icon" :size="16"><component :is="item.icon" /></el-icon>
          <span>{{ item.label }}</span>
        </div>
      </template>
    </div>
  </Teleport>
</template>

<style lang="scss" scoped>
.app-contextmenu-overlay {
  position: fixed;
  inset: 0;
  z-index: $z-contextmenu - 1;
}

.app-contextmenu {
  position: fixed;
  z-index: $z-contextmenu;
  min-width: 160px;
  max-width: 220px;
  padding: $spacing-xs;
  background-color: var(--color-bg-elevated);
  border: 1px solid var(--color-border);
  border-radius: $radius-base;
  box-shadow: var(--shadow-lg);

  &__item {
    @include flex-center;
    justify-content: flex-start;
    gap: $spacing-sm;
    padding: $spacing-sm $spacing-md;
    border-radius: $radius-sm;
    cursor: pointer;
    font-size: $font-size-sm;
    color: var(--color-text-primary);
    transition: background-color 0.1s;

    &:hover:not(&--disabled) {
      background-color: var(--color-surface-hover);
    }

    &--disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    &--danger {
      color: $color-danger;
    }
  }

  &__divider {
    height: 1px;
    margin: $spacing-xs $spacing-sm;
    background-color: var(--color-border);
  }
}
</style>

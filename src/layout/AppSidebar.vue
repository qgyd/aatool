<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAppStore } from '@/stores/useAppStore'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()

interface MenuItem {
  path: string
  title: string
  icon: string
  children?: MenuItem[]
}

const menuItems: MenuItem[] = [
  { path: '/home', title: '首页', icon: 'HomeFilled' },
  { path: '/knowledge', title: '知识库', icon: 'Reading' },
  { path: '/agent', title: '智能体', icon: 'Cpu' },
  { path: '/chat', title: 'AI 对话', icon: 'ChatDotRound' },
  { path: '/user/models', title: '模型配置', icon: 'Setting' },
  { path: '/user', title: '用户', icon: 'User' },
]

const activeMenu = computed(() => {
  // 最长路径匹配优先（/user/models 优先于 /user）
  let best = ''
  for (const item of menuItems) {
    if (route.path.startsWith(item.path) && item.path.length > best.length) {
      best = item.path
    }
  }
  return best || route.path
})

function navigate(path: string) {
  router.push(path)
}
</script>

<template>
  <aside class="app-sidebar" :class="{ 'app-sidebar--collapsed': appStore.sidebarCollapsed }">
    <div class="app-sidebar__logo">
      <span v-if="!appStore.sidebarCollapsed" class="app-sidebar__logo-text">AI 智能平台</span>
      <span v-else class="app-sidebar__logo-icon">AI</span>
    </div>

    <nav class="app-sidebar__nav">
      <div
        v-for="item in menuItems"
        :key="item.path"
        class="app-sidebar__item"
        :class="{ 'app-sidebar__item--active': activeMenu === item.path }"
        @click="navigate(item.path)"
      >
        <el-icon :size="20">
          <component :is="item.icon" />
        </el-icon>
        <span v-if="!appStore.sidebarCollapsed" class="app-sidebar__item-text">{{ item.title }}</span>
      </div>
    </nav>

    <div class="app-sidebar__footer">
      <div
        class="app-sidebar__collapse-btn"
        @click="appStore.toggleSidebar()"
      >
        <el-icon :size="18">
          <component :is="appStore.sidebarCollapsed ? 'Expand' : 'Fold'" />
        </el-icon>
      </div>
    </div>
  </aside>
</template>

<style lang="scss" scoped>
.app-sidebar {
  width: 220px;
  height: 100vh;
  display: flex;
  flex-direction: column;
  background-color: var(--sidebar-bg);
  border-right: 1px solid var(--color-border);
  transition: width 0.2s ease;
  flex-shrink: 0;

  &--collapsed {
    width: 64px;
  }

  &__logo {
    height: 56px;
    @include flex-center;
    padding: 0 $spacing-md;
    border-bottom: 1px solid var(--color-border);

    &-text {
      font-size: $font-size-lg;
      font-weight: $font-weight-semibold;
      color: $color-primary;
    }

    &-icon {
      font-size: $font-size-lg;
      font-weight: $font-weight-bold;
      color: $color-primary;
    }
  }

  &__nav {
    flex: 1;
    padding: $spacing-sm;
    overflow-y: auto;
  }

  &__item {
    @include flex-center;
    justify-content: flex-start;
    gap: $spacing-sm;
    padding: $spacing-sm $spacing-md;
    margin-bottom: 2px;
    border-radius: $radius-base;
    cursor: pointer;
    color: var(--color-text-secondary);
    transition: all 0.15s ease;
    user-select: none;

    &:hover {
      background-color: var(--color-surface-hover);
      color: var(--color-text-primary);
    }

    &--active {
      background-color: rgba($color-primary, 0.1);
      color: $color-primary;

      &:hover {
        background-color: rgba($color-primary, 0.15);
        color: $color-primary;
      }
    }

    &-text {
      font-size: $font-size-base;
      font-weight: $font-weight-medium;
    }
  }

  &__footer {
    padding: $spacing-sm;
    border-top: 1px solid var(--color-border);
  }

  &__collapse-btn {
    @include flex-center;
    height: 36px;
    border-radius: $radius-base;
    cursor: pointer;
    color: var(--color-text-tertiary);
    transition: all 0.15s ease;

    &:hover {
      background-color: var(--color-surface-hover);
      color: var(--color-text-primary);
    }
  }
}
</style>

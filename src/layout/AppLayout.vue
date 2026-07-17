<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAppStore } from '@/stores/useAppStore'
import AppSidebar from './AppSidebar.vue'
import AppHeader from './AppHeader.vue'

const appStore = useAppStore()

// 自动更新状态
const updateAvailable = ref(false)
const updateProgress = ref(0)
const updateDownloaded = ref(false)

onMounted(() => {
  if (!window.electronAPI) return

  window.electronAPI.onUpdateAvailable(() => {
    updateAvailable.value = true
  })

  window.electronAPI.onUpdateProgress(progress => {
    updateProgress.value = progress
  })

  // TODO: 监听 update-downloaded 事件
})

async function installUpdate() {
  try {
    await window.electronAPI?.invoke('app:install-update')
  } catch {
    // 降级：刷新页面
    location.reload()
  }
}
</script>

<template>
  <div class="app-layout" :class="{ 'app-layout--collapsed': appStore.sidebarCollapsed }">
    <AppSidebar />
    <div class="app-layout__main">
      <AppHeader />

      <!-- 更新提示 -->
      <div v-if="updateAvailable && !updateDownloaded" class="app-layout__update-banner">
        <span>正在下载更新... {{ Math.round(updateProgress) }}%</span>
        <el-progress :percentage="Math.round(updateProgress)" :stroke-width="6" />
      </div>
      <div v-else-if="updateDownloaded" class="app-layout__update-banner app-layout__update-banner--ready">
        <span>新版本已就绪</span>
        <el-button size="small" type="primary" @click="installUpdate">立即重启</el-button>
      </div>

      <main class="app-layout__content">
        <router-view v-slot="{ Component }">
          <transition name="fade" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.app-layout {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background-color: var(--color-bg-base);

  &__main {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    overflow: hidden;
  }

  &__content {
    flex: 1;
    min-height: 0;
    padding: $spacing-lg;
    overflow-y: auto;
    overflow-x: hidden;
    @include custom-scrollbar;
  }

  &__update-banner {
    @include flex-between;
    padding: $spacing-sm $spacing-lg;
    background-color: rgba($color-primary, 0.08);
    border-bottom: 1px solid rgba($color-primary, 0.2);
    font-size: $font-size-sm;

    &--ready {
      background-color: rgba($color-success, 0.08);
      border-bottom-color: rgba($color-success, 0.2);
    }

    .el-progress {
      width: 160px;
    }
  }
}
</style>

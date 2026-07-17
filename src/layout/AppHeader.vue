<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/useAppStore'
import { useUserStore } from '@/stores/useUserStore'
import { useTheme } from '@/hooks/useTheme'
import { useNetwork } from '@/hooks/useNetwork'

const router = useRouter()
const appStore = useAppStore()
const userStore = useUserStore()
const { isDark, toggle } = useTheme()
const { online } = useNetwork()

// 有网用远程 url，无网回退本地 base64，都没有则不传（显示默认图标）
const avatarSrc = computed(() => {
  const u = userStore.currentUser
  if (!u) return ''
  return online.value && u.avatar ? u.avatar : u.avatarLocal || ''
})

function goToProfile() {
  router.push('/user/profile')
}
</script>

<template>
  <header class="app-header">
    <div class="app-header__left">
      <span class="app-header__title">{{ $route.meta.title || 'AI 智能平台' }}</span>
    </div>

    <div class="app-header__right">
      <el-button
        :icon="isDark ? 'Sunny' : 'Moon'"
        circle
        size="small"
        @click="toggle()"
      />
      <div class="app-header__avatar" @click="goToProfile" title="个人资料">
        <img v-if="avatarSrc" :src="avatarSrc" alt="头像" @error="(e: Event) => (e.target as HTMLImageElement).style.display='none'" />
        <el-avatar v-if="!avatarSrc" :size="32" icon="UserFilled" />
      </div>
    </div>
  </header>
</template>

<style lang="scss" scoped>
.app-header {
  height: 56px;
  @include flex-between;
  padding: 0 $spacing-lg;
  background-color: var(--header-bg);
  border-bottom: 1px solid var(--color-border);
  backdrop-filter: blur(8px);
  flex-shrink: 0;

  &__title {
    font-size: $font-size-md;
    font-weight: $font-weight-semibold;
    color: var(--color-text-primary);
  }

  &__right {
    @include flex-center;
    gap: $spacing-md;
  }

  &__avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    overflow: hidden;
    cursor: pointer;
    transition: opacity 0.2s, box-shadow 0.2s;
    flex-shrink: 0;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }

    &:hover {
      opacity: 0.85;
      box-shadow: 0 0 0 2px var(--color-primary);
    }
  }
}
</style>

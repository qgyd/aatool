<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '@/stores/useAppStore'
import { useTheme } from '@/hooks/useTheme'
import { appAPI } from '@/api/modules/app.api'

const appStore = useAppStore()
const router = useRouter()
useTheme()

onMounted(async () => {
  // 检测是否需要首次引导
  try {
    const result = await appAPI.checkOnboarding()
    if (result.needsOnboarding) {
      router.replace('/onboarding')
    }
  } catch {
    // IPC 失败时忽略，不阻塞正常使用
  }
})
</script>

<template>
  <router-view />
</template>

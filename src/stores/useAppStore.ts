import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Theme } from '@/types/theme'

export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref(false)
  const theme = ref<Theme>('system')
  const locale = ref('zh-CN')

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function setTheme(t: Theme) {
    theme.value = t
  }

  return { sidebarCollapsed, theme, locale, toggleSidebar, setTheme }
})

import { ref, watchEffect } from 'vue'
import { useStorage } from './useStorage'

export type Theme = 'light' | 'dark' | 'system'

export function useTheme() {
  const preference = useStorage<Theme>('app:theme', 'system')
  const isDark = ref(false)

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

  function getEffectiveTheme(): 'light' | 'dark' {
    if (preference.value === 'system') {
      return mediaQuery.matches ? 'dark' : 'light'
    }
    return preference.value
  }

  function applyTheme(effective: 'light' | 'dark') {
    document.documentElement.setAttribute('data-theme', effective)
    isDark.value = effective === 'dark'
  }

  watchEffect(() => applyTheme(getEffectiveTheme()))

  mediaQuery.addEventListener('change', () => {
    if (preference.value === 'system') {
      applyTheme(mediaQuery.matches ? 'dark' : 'light')
    }
  })

  function setTheme(theme: Theme) {
    preference.value = theme
  }

  function toggle() {
    setTheme(isDark.value ? 'light' : 'dark')
  }

  return { theme: preference, isDark, setTheme, toggle }
}

import { defineStore } from 'pinia'
import { ref, watch } from 'vue'
import type { Theme, FontSize, Language } from '@/types/theme'
import { settingsAPI } from '@/api/modules/settings.api'
import { useStorage } from '@/hooks/useStorage'

/** 设置项默认值 */
const DEFAULTS = {
  theme: 'system' as Theme,
  fontSize: 'medium' as FontSize,
  language: 'zh-CN' as Language,
  autoStart: false,
  minimizeToTray: true,
  shortcuts: {} as Record<string, string>,
}

/** 设置键名映射 */
const KEYS = {
  theme: 'app.theme',
  fontSize: 'app.fontSize',
  language: 'app.language',
  autoStart: 'app.autoStart',
  minimizeToTray: 'app.minimizeToTray',
  shortcuts: 'app.shortcuts',
}

export const useSettingsStore = defineStore('settings', () => {
  // 外观偏好
  const theme = ref<Theme>(DEFAULTS.theme)
  const fontSize = ref<FontSize>(DEFAULTS.fontSize)
  const language = ref<Language>(DEFAULTS.language)

  // 通用设置
  const autoStart = ref(DEFAULTS.autoStart)
  const minimizeToTray = ref(DEFAULTS.minimizeToTray)

  // 快捷键
  const shortcuts = ref<Record<string, string>>({ ...DEFAULTS.shortcuts })

  const loaded = ref(false)

  /** 从后端加载所有设置，合并 localStorage 中的主题（主题即时生效需要 localStorage） */
  async function loadSettings() {
    // 主题优先从 localStorage 读取（即时生效，由 useTheme hook 管理）
    const localTheme = localStorage.getItem('app:theme')
    if (localTheme) {
      theme.value = JSON.parse(localTheme) as Theme
    }

    try {
      const all = await settingsAPI.getAll()
      if (all[KEYS.fontSize]) fontSize.value = all[KEYS.fontSize] as FontSize
      if (all[KEYS.language]) language.value = all[KEYS.language] as Language
      if (all[KEYS.autoStart] !== undefined) autoStart.value = all[KEYS.autoStart] as boolean
      if (all[KEYS.minimizeToTray] !== undefined) minimizeToTray.value = all[KEYS.minimizeToTray] as boolean
      if (all[KEYS.shortcuts]) shortcuts.value = all[KEYS.shortcuts] as Record<string, string>
    } catch {
      // IPC 不可用时使用默认值
    }

    // 尝试读取系统级开机自启状态
    try {
      const sysAutoStart = await settingsAPI.getAutoLaunch()
      autoStart.value = sysAutoStart
    } catch {
      // 降级
    }

    loaded.value = true
  }

  /** 保存主题（同时写入 localStorage 以即时生效 + 写入数据库持久化） */
  async function setTheme(value: Theme) {
    theme.value = value
    localStorage.setItem('app:theme', JSON.stringify(value))
    try { await settingsAPI.set(KEYS.theme, value) } catch { /* 降级 */ }
  }

  /** 保存字体大小 */
  async function setFontSize(value: FontSize) {
    fontSize.value = value
    try { await settingsAPI.set(KEYS.fontSize, value) } catch { /* 降级 */ }
  }

  /** 保存语言 */
  async function setLanguage(value: Language) {
    language.value = value
    try { await settingsAPI.set(KEYS.language, value) } catch { /* 降级 */ }
  }

  /** 设置开机自启（同时操作系统级设置） */
  async function setAutoStart(value: boolean) {
    autoStart.value = value
    try {
      await settingsAPI.setAutoLaunch(value)
      await settingsAPI.set(KEYS.autoStart, value)
    } catch { /* 降级 */ }
  }

  /** 设置最小化到托盘 */
  async function setMinimizeToTray(value: boolean) {
    minimizeToTray.value = value
    try { await settingsAPI.set(KEYS.minimizeToTray, value) } catch { /* 降级 */ }
  }

  /** 保存快捷键 */
  async function setShortcuts(value: Record<string, string>) {
    shortcuts.value = value
    try { await settingsAPI.set(KEYS.shortcuts, value) } catch { /* 降级 */ }
  }

  return {
    // state
    theme, fontSize, language, autoStart, minimizeToTray, shortcuts, loaded,
    // actions
    loadSettings, setTheme, setFontSize, setLanguage, setAutoStart, setMinimizeToTray, setShortcuts,
  }
})

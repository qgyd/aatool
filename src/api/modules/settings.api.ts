import { invoke } from '../request'

export const settingsAPI = {
  getAll: () => invoke<Record<string, unknown>>('settings:get-all'),

  get: (key: string) => invoke<unknown>('settings:get', key),

  set: (key: string, value: unknown) => invoke<boolean>('settings:set', key, value),

  setMany: (entries: Record<string, unknown>) => invoke<void>('settings:set-many', entries),

  clear: () => invoke<void>('settings:clear'),

  // Electron 系统级设置
  getAutoLaunch: () => invoke<boolean>('settings:get-auto-launch'),

  setAutoLaunch: (enabled: boolean) => invoke<boolean>('settings:set-auto-launch', enabled),
}

import { ipcMain, app } from 'electron'
import { settingsService } from '../services/settings.service'

function safe<T>(fn: (...args: any[]) => T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) { console.error('[settings IPC]', err.message); return null }
  }
}

export function registerSettingsIPC(): void {
  // 通用 settings 表 CRUD
  ipcMain.handle('settings:get-all', safe(settingsService.getAll.bind(settingsService)))
  ipcMain.handle('settings:get', safe((_key: string) => settingsService.get(_key)))
  ipcMain.handle('settings:set', safe((_key: string, _value: unknown) => settingsService.set(_key, _value)))
  ipcMain.handle('settings:set-many', safe((_entries: Record<string, unknown>) => settingsService.setMany(_entries)))
  ipcMain.handle('settings:clear', safe(settingsService.clearAll.bind(settingsService)))

  // Electron 系统级设置
  ipcMain.handle('settings:get-auto-launch', safe(() => {
    const loginItem = app.getLoginItemSettings()
    return loginItem.openAtLogin
  }))

  ipcMain.handle('settings:set-auto-launch', safe((_enabled: boolean) => {
    app.setLoginItemSettings({ openAtLogin: _enabled })
    return true
  }))
}

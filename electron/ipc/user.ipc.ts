import { ipcMain } from 'electron'
import { userService } from '../services/user.service'

function safe<T>(fn: (...args: any[]) => T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) { console.error('[user IPC]', err.message); return null }
  }
}

export function registerUserIPC(): void {
  ipcMain.handle('user:profile', safe(userService.getProfile.bind(userService)))
  ipcMain.handle('user:update-profile', safe(userService.updateProfile.bind(userService)))
}

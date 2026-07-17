import { ipcMain } from 'electron'
import { modelService } from '../services/model.service'

function safe<T>(fn: (...args: any[]) => T, fallback: T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) { console.error('[model IPC]', err.message); return fallback }
  }
}

export function registerModelIPC(): void {
  ipcMain.handle('model:list', safe(modelService.list.bind(modelService), []))
  ipcMain.handle('model:detail', safe(modelService.detail.bind(modelService), null))
  ipcMain.handle('model:create', safe(modelService.create.bind(modelService), null))
  ipcMain.handle('model:update', safe(modelService.update.bind(modelService), null))
  ipcMain.handle('model:remove', safe(modelService.remove.bind(modelService), undefined))
  ipcMain.handle('model:set-default', safe(modelService.setDefault.bind(modelService), []))
  ipcMain.handle('model:get-default', safe(modelService.getDefault.bind(modelService), null))

  // 新增：获取解密后的 API Key（返回明文，仅用于 renderer 内存中 fetch）
  ipcMain.handle('model:get-api-key', safe((modelId: string) => {
    return modelService.getDecryptedApiKey(modelId)
  }, null))
}

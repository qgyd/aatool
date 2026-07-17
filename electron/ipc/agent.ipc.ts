import { ipcMain } from 'electron'
import { agentService } from '../services/agent.service'

function safe<T>(fn: (...args: any[]) => T, fallback: T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) { console.error('[agent IPC]', err.message); return fallback }
  }
}

export function registerAgentIPC(): void {
  ipcMain.handle('agent:list', safe(agentService.list.bind(agentService), []))
  ipcMain.handle('agent:detail', safe(agentService.detail.bind(agentService), null))
  ipcMain.handle('agent:create', safe(agentService.create.bind(agentService), null))
  ipcMain.handle('agent:update', safe(agentService.update.bind(agentService), null))
  ipcMain.handle('agent:remove', safe(agentService.remove.bind(agentService), undefined))
}

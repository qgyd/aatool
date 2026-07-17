import { ipcMain } from 'electron'
import { workflowService, type WorkflowGraph } from '../services/workflow.service'

function safe<T>(fn: (...args: any[]) => T, fallback: T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) { console.error('[workflow IPC]', err.message); return fallback }
  }
}

export function registerWorkflowIPC(): void {
  ipcMain.handle('workflow:list', safe(workflowService.list.bind(workflowService), []))
  ipcMain.handle('workflow:detail', safe(workflowService.detail.bind(workflowService), null))
  ipcMain.handle('workflow:create', safe(workflowService.create.bind(workflowService), null))
  ipcMain.handle('workflow:save', safe(
    (agentId: string, graph: WorkflowGraph, name?: string, id?: string) =>
      workflowService.save(agentId, graph, name, id),
    null
  ))
  ipcMain.handle('workflow:remove', safe(workflowService.remove.bind(workflowService), undefined))
}

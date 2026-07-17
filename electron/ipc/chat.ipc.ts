import { ipcMain } from 'electron'
import { chatService } from '../services/chat.service'

function safe<T>(fn: (...args: any[]) => T, fallback: T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) { console.error('[chat IPC]', err.message); return fallback }
  }
}

export function registerChatIPC(): void {
  ipcMain.handle('chat:sessions', safe(chatService.sessions.bind(chatService), { data: [], total: 0, page: 1, pageSize: 50 }))
  ipcMain.handle('chat:messages', safe(chatService.messages.bind(chatService), []))
  ipcMain.handle('chat:create-session', safe(chatService.createSession.bind(chatService), null))
  ipcMain.handle('chat:delete-session', safe(chatService.deleteSession.bind(chatService), undefined))
  ipcMain.handle('chat:rename-session', safe(chatService.renameSession.bind(chatService), undefined))
  ipcMain.handle('chat:toggle-pin', safe(chatService.togglePin.bind(chatService), undefined))
  ipcMain.handle('chat:save-session-messages', safe(chatService.saveSessionMessages.bind(chatService), undefined))

  // 新增：对话消息搜索
  ipcMain.handle('chat:search-messages', safe(chatService.searchMessages.bind(chatService), []))
}

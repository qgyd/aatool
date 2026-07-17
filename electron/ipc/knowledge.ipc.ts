import { ipcMain } from 'electron'
import { knowledgeService } from '../services/knowledge.service'

function safe<T>(fn: (...args: any[]) => T) {
  return (_e: Electron.IpcMainInvokeEvent, ...args: any[]) => {
    try { return fn(...args) }
    catch (err: any) {
      console.error('[knowledge IPC]', err.message)
      return args[0]?.page ? { data: [], total: 0, page: args[0].page, pageSize: args[0].pageSize || 20 } : null
    }
  }
}

function safeAsync<T>(fn: (...args: any[]) => Promise<T>, fallback: T) {
  return async (_e: Electron.IpcMainInvokeEvent, ...args: any[]): Promise<T> => {
    try { return await fn(...args) }
    catch (err: any) {
      console.error('[knowledge IPC]', err.message)
      return fallback
    }
  }
}

export function registerKnowledgeIPC(): void {
  ipcMain.handle('knowledge:list', safe(knowledgeService.list.bind(knowledgeService)))
  ipcMain.handle('knowledge:detail', safe(knowledgeService.detail.bind(knowledgeService)))
  ipcMain.handle('knowledge:create', safe(knowledgeService.create.bind(knowledgeService)))
  ipcMain.handle('knowledge:update', safe(knowledgeService.update.bind(knowledgeService)))
  ipcMain.handle('knowledge:remove', safe(knowledgeService.remove.bind(knowledgeService)))
  ipcMain.handle('knowledge:search', safe(knowledgeService.search.bind(knowledgeService)))

  // 新增：文档嵌入
  ipcMain.handle('knowledge:embed-document', safeAsync(
    (documentId: string) => knowledgeService.embedDocument(documentId),
    { chunkCount: 0, embeddingCount: 0 }
  ))

  // 新增：向量检索
  ipcMain.handle('knowledge:vector-search', safeAsync(
    (request: any) => knowledgeService.vectorSearch(request),
    []
  ))

  // 新增：重建知识库嵌入
  ipcMain.handle('knowledge:rebuild-embeddings', safeAsync(
    (kbId: string) => knowledgeService.rebuildEmbeddings(kbId),
    { documentCount: 0, totalChunks: 0 }
  ))
}

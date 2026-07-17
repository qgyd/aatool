import { contextBridge, ipcRenderer } from 'electron'

contextBridge.exposeInMainWorld('electronAPI', {
  invoke: (channel: string, ...args: unknown[]) => ipcRenderer.invoke(channel, ...args),

  onStreamChunk: (callback: (chunk: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, chunk: string) => callback(chunk)
    ipcRenderer.on('chat:stream-chunk', handler)
    return () => ipcRenderer.removeListener('chat:stream-chunk', handler)
  },

  onUpdateAvailable: (callback: (info: unknown) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, info: unknown) => callback(info)
    ipcRenderer.on('app:update-available', handler)
    return () => ipcRenderer.removeListener('app:update-available', handler)
  },

  onUpdateProgress: (callback: (progress: number) => void) => {
    const handler = (_e: Electron.IpcRendererEvent, progress: number) => callback(progress)
    ipcRenderer.on('app:update-progress', handler)
    return () => ipcRenderer.removeListener('app:update-progress', handler)
  },

  on: (channel: string, callback: (...args: unknown[]) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => callback(...args)
    ipcRenderer.on(channel, handler)
    return () => ipcRenderer.removeListener(channel, handler)
  },
})

// 导出 IPC 通道名称常量，供 renderer 层类型检查使用
export const IPC_CHANNELS = {
  // 知识库
  KNOWLEDGE_LIST: 'knowledge:list',
  KNOWLEDGE_DETAIL: 'knowledge:detail',
  KNOWLEDGE_CREATE: 'knowledge:create',
  KNOWLEDGE_UPDATE: 'knowledge:update',
  KNOWLEDGE_REMOVE: 'knowledge:remove',
  KNOWLEDGE_SEARCH: 'knowledge:search',
  KNOWLEDGE_EMBED_DOCUMENT: 'knowledge:embed-document',
  KNOWLEDGE_VECTOR_SEARCH: 'knowledge:vector-search',
  KNOWLEDGE_REBUILD_EMBEDDINGS: 'knowledge:rebuild-embeddings',
  // 模型
  MODEL_LIST: 'model:list',
  MODEL_DETAIL: 'model:detail',
  MODEL_CREATE: 'model:create',
  MODEL_UPDATE: 'model:update',
  MODEL_REMOVE: 'model:remove',
  MODEL_SET_DEFAULT: 'model:set-default',
  MODEL_GET_DEFAULT: 'model:get-default',
  MODEL_GET_API_KEY: 'model:get-api-key',
  // 对话
  CHAT_SESSIONS: 'chat:sessions',
  CHAT_MESSAGES: 'chat:messages',
  CHAT_CREATE_SESSION: 'chat:create-session',
  CHAT_DELETE_SESSION: 'chat:delete-session',
  CHAT_RENAME_SESSION: 'chat:rename-session',
  CHAT_TOGGLE_PIN: 'chat:toggle-pin',
  CHAT_SAVE_SESSION_MESSAGES: 'chat:save-session-messages',
  CHAT_SEARCH_MESSAGES: 'chat:search-messages',
  // 应用
  APP_GET_VERSION: 'app:get-version',
  APP_INSTALL_UPDATE: 'app:install-update',
  APP_EXPORT_DATA: 'app:export-data',
  APP_IMPORT_DATA: 'app:import-data',
  APP_CHECK_ONBOARDING: 'app:check-onboarding',
  // 文件上传
  FILE_OPEN_DIALOG: 'file:open-dialog',
  FILE_UPLOAD: 'file:upload',
  FILE_UPLOAD_PROGRESS: 'file:upload-progress',
} as const

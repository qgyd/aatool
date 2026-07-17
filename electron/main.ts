import { app, BrowserWindow, safeStorage } from 'electron'
import { join } from 'path'
import { initDatabase } from './database'
import { registerAllIPC } from './ipc'
import { encryptionService } from './services/encryption.service'
import { configureModelCache } from './utils/model-downloader'
import { logger } from './utils/logger'

let mainWindow: BrowserWindow | null = null

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL)
    mainWindow.webContents.openDevTools()
  } else if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(__dirname, '../dist/index.html'))
  }
}

app.whenReady().then(async () => {
  // 1. 先注册 IPC（数据库挂了也不影响页面渲染）
  console.log('[Main] registering IPC handlers...')
  registerAllIPC()
  console.log('[Main] IPC handlers registered')

  // 2. 配置 Embedding 模型缓存目录
  configureModelCache()

  // 3. 初始化数据库（失败不阻塞）
  try {
    initDatabase()
    console.log('[Main] database initialized')

    // 3.1 检查 safeStorage 可用性并迁移明文 API Key
    if (safeStorage.isEncryptionAvailable()) {
      console.log('[Main] safeStorage available, migrating plaintext API keys...')
      encryptionService.migratePlaintextKeys()
    } else {
      logger.warn('[Main] safeStorage 不可用，API Key 将使用 base64 降级编码')
    }
  } catch (e) {
    console.error('[Main] database init failed:', e)
  }

  // 4. 创建窗口
  await createWindow()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

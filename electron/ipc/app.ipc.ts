import { ipcMain, app, BrowserWindow } from 'electron'
import { getDatabase } from '../database'
import { backupService } from '../services/backup.service'
import { logger } from '../utils/logger'

/**
 * app.ipc — 应用级 IPC 通道
 *
 * - app:export-data   导出数据备份（dialog 选择路径 → backupService 执行）
 * - app:import-data    导入数据备份（dialog 选择路径 → backupService 执行）
 * - app:check-onboarding  检测是否需要首次引导
 */
export function registerAppIPC(): void {
  /** 导出数据：dialog 选路径 → backupService 执行 WAL checkpoint + 文件复制 */
  ipcMain.handle('app:export-data', async (): Promise<{ success: boolean; path?: string; error?: string }> => {
    try {
      const { dialog } = await import('electron')
      const win = BrowserWindow.getFocusedWindow() || undefined

      const result = await dialog.showSaveDialog(win!, {
        title: '导出数据备份',
        defaultPath: `aiagrnt-backup-${new Date().toISOString().slice(0, 10)}.db`,
        filters: [{ name: '数据库文件', extensions: ['db'] }],
      })

      if (result.canceled || !result.filePath) {
        return { success: false, error: '用户取消导出' }
      }

      return backupService.exportData(result.filePath)
    } catch (err) {
      logger.error('[AppIPC] 数据导出失败', { error: (err as Error).message })
      return { success: false, error: (err as Error).message }
    }
  })

  /** 导入数据：dialog 选路径 → backupService 执行关闭连接+替换+重初始化+重启 */
  ipcMain.handle('app:import-data', async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const { dialog } = await import('electron')
      const win = BrowserWindow.getFocusedWindow() || undefined

      const result = await dialog.showOpenDialog(win!, {
        title: '导入数据备份',
        properties: ['openFile'],
        filters: [{ name: '数据库文件', extensions: ['db'] }],
      })

      if (result.canceled || result.filePaths.length === 0) {
        return { success: false, error: '用户取消导入' }
      }

      return backupService.importData(result.filePaths[0])
    } catch (err) {
      logger.error('[AppIPC] 数据导入失败', { error: (err as Error).message })
      return { success: false, error: (err as Error).message }
    }
  })

  /** 检测是否需要首次引导 */
  ipcMain.handle('app:check-onboarding', (): { needsOnboarding: boolean } => {
    try {
      const db = getDatabase()
      // 检查是否有模型配置
      const modelCount = db.prepare('SELECT COUNT(*) as count FROM ai_model_configs').get() as { count: number }
      // 检查是否有智能体
      const agentCount = db.prepare('SELECT COUNT(*) as count FROM agents').get() as { count: number }

      const needsOnboarding = modelCount.count === 0 && agentCount.count === 0
      return { needsOnboarding }
    } catch (err) {
      logger.error('[AppIPC] 检测首次引导失败', { error: (err as Error).message })
      return { needsOnboarding: false }
    }
  })
}

import { getDatabase, closeDatabase, reinitDatabase } from '../database'
import { app } from 'electron'
import fs from 'fs'
import path from 'path'
import { logger } from '../utils/logger'

/**
 * BackupService — 数据备份与恢复。
 *
 * 导出流程：
 * 1. WAL checkpoint(TRUNCATE) — 将 WAL 日志写入主数据库
 * 2. 复制 .db 文件到用户选择的路径
 *
 * 导入流程：
 * 1. 关闭当前数据库连接
 * 2. 复制用户选择的 .db 文件到数据目录
 * 3. 重新初始化数据库（自动执行迁移）
 * 4. 重启应用
 */
class BackupServiceClass {
  /** 数据库文件路径 */
  private getDbPath(): string {
    return path.join(app.getPath('userData'), 'ai-platform.db')
  }

  /**
   * 导出数据备份。
   *
   * @param filePath 用户选择的保存路径
   * @returns { success, path }
   */
  async exportData(filePath: string): Promise<{ success: boolean; path?: string; error?: string }> {
    try {
      const db = getDatabase()

      // 1. WAL checkpoint：将 WAL 日志写入主数据库文件
      db.pragma('wal_checkpoint(TRUNCATE)')

      // 2. 复制数据库文件
      const dbPath = this.getDbPath()
      fs.copyFileSync(dbPath, filePath)

      logger.info('[BackupService] 数据导出成功', { path: filePath })
      return { success: true, path: filePath }
    } catch (err) {
      logger.error('[BackupService] 数据导出失败', { error: (err as Error).message })
      return { success: false, error: (err as Error).message }
    }
  }

  /**
   * 导入数据备份。
   *
   * @param filePath 用户选择的导入文件路径
   * @returns { success }
   */
  async importData(filePath: string): Promise<{ success: boolean; error?: string }> {
    try {
      // 验证文件存在
      if (!fs.existsSync(filePath)) {
        return { success: false, error: '备份文件不存在' }
      }

      const dbPath = this.getDbPath()

      // 1. 关闭当前数据库连接
      closeDatabase()

      // 2. 复制备份文件到数据库路径
      fs.copyFileSync(filePath, dbPath)

      // 3. 重新初始化数据库（自动执行迁移，确保 schema 最新）
      reinitDatabase()

      logger.info('[BackupService] 数据导入成功，即将重启应用')

      // 4. 重启应用
      setTimeout(() => {
        app.relaunch()
        app.exit(0)
      }, 500)

      return { success: true }
    } catch (err) {
      logger.error('[BackupService] 数据导入失败', { error: (err as Error).message })
      return { success: false, error: (err as Error).message }
    }
  }
}

/** 备份服务单例 */
export const backupService = new BackupServiceClass()

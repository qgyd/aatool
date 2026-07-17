import Database from 'better-sqlite3'
import path from 'path'
import { app } from 'electron'
import fs from 'fs'
import { runMigrations } from './migrate'
import { logger } from '../utils/logger'

let db: Database.Database

/**
 * 加载 sqlite-vec 原生扩展。
 *
 * sqlite-vec npm 包提供 `getLoadablePath()` 函数返回当前平台对应的扩展文件路径。
 * 在 Electron 打包后（asar unpack），需要通过 process.resourcesPath 找到解包路径。
 */
function loadSqliteVec(database: Database.Database): void {
  try {
    // 动态导入 sqlite-vec，避免在未安装时崩溃
    let sqliteVec: { getLoadablePath: () => string } | null = null
    try {
      sqliteVec = require('sqlite-vec')
    } catch {
      logger.warn('[DB] sqlite-vec 包未安装，向量检索功能将不可用')
      return
    }

    // 获取扩展文件路径
    let extensionPath: string | null = null
    try {
      extensionPath = sqliteVec.getLoadablePath()
    } catch {
      // 打包后 fallback：在 resourcesPath 下查找
      const platformExt = process.platform === 'win32' ? 'vec0.dll' : process.platform === 'darwin' ? 'vec0.dylib' : 'vec0.so'
      const bundledPath = path.join(process.resourcesPath || '', 'sqlite-vec', platformExt)
      if (fs.existsSync(bundledPath)) {
        extensionPath = bundledPath
      }
    }

    if (!extensionPath) {
      logger.warn('[DB] 无法找到 sqlite-vec 扩展文件，向量检索功能将不可用')
      return
    }

    database.loadExtension(extensionPath)
    // 验证 vec0 模块可用
    const version = database.prepare('SELECT vec_version() as v').get() as { v: string } | undefined
    logger.info('[DB] sqlite-vec 扩展加载成功', { version: version?.v || 'unknown' })
  } catch (err) {
    logger.error('[DB] sqlite-vec 扩展加载失败', { error: (err as Error).message })
  }
}

export function initDatabase(): Database.Database {
  const dbPath = path.join(app.getPath('userData'), 'ai-platform.db')

  db = new Database(dbPath)

  db.pragma('journal_mode = WAL')
  db.pragma('foreign_keys = ON')
  db.pragma('synchronous = NORMAL')
  db.pragma('cache_size = -64000')

  // 加载 sqlite-vec 向量扩展（在迁移之前加载，确保 vec0 虚拟表可创建）
  loadSqliteVec(db)

  runMigrations(db)

  console.log('[DB] 数据库初始化完成:', dbPath)
  return db
}

export function getDatabase(): Database.Database {
  if (!db) throw new Error('数据库未初始化，先调用 initDatabase()')
  return db
}

/**
 * 关闭数据库连接（用于数据恢复时替换文件）。
 */
export function closeDatabase(): void {
  if (db) {
    db.close()
    db = undefined as unknown as Database.Database
    console.log('[DB] 数据库连接已关闭')
  }
}

/**
 * 重新初始化数据库（用于数据导入后重新加载）。
 */
export function reinitDatabase(): Database.Database {
  closeDatabase()
  return initDatabase()
}

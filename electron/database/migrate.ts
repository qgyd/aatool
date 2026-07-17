import type Database from 'better-sqlite3'
import fs from 'fs'
import path from 'path'

export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version   INTEGER PRIMARY KEY,
      filename  TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  const applied = new Set(
    (db.prepare('SELECT version FROM _migrations').all() as { version: number }[]).map(r => r.version)
  )

  // 尝试多个可能的迁移文件路径
  const possiblePaths = [
    path.join(__dirname, 'migrations'),                              // 打包后（dist-electron/migrations/）
    path.join(__dirname, '..', 'electron', 'database', 'migrations'), // 开发模式（从 dist-electron 回溯到源码目录）
    path.join(process.cwd(), 'electron', 'database', 'migrations'),   // 备选：从项目根目录查找
  ]
  const migrationsDir = possiblePaths.find(p => fs.existsSync(p))
  if (!migrationsDir) {
    console.warn('[DB] 未找到 migrations 目录，跳过迁移')
    return
  }

  const files = fs.readdirSync(migrationsDir)
    .filter(f => f.endsWith('.sql'))
    .sort()

  for (const file of files) {
    const version = parseInt(file.split('_')[0], 10)
    if (applied.has(version)) continue

    const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf-8')
    db.transaction(() => {
      db.exec(sql)
      db.prepare('INSERT INTO _migrations (version, filename) VALUES (?, ?)').run(version, file)
    })()
    console.log(`[DB] 迁移 ${file} 已应用`)
  }
}

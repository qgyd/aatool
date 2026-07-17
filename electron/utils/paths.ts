import { app } from 'electron'
import path from 'path'

let _userDataPath: string | null = null

function getUserDataPath(): string {
  if (_userDataPath) return _userDataPath
  _userDataPath = app.getPath('userData')
  return _userDataPath
}

export function getUserDataDir(): string {
  return getUserDataPath()
}

export function getDbPath(): string {
  return path.join(getUserDataPath(), 'ai-platform.db')
}

export function getBackupDir(): string {
  return path.join(getUserDataPath(), 'backups')
}

export function getLogDir(): string {
  return path.join(getUserDataPath(), 'logs')
}

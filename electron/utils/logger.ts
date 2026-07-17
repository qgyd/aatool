/**
 * 统一日志模块 —— 基于 electron-log
 *
 * 设计目标：
 * 1. 主进程（BrowserProcess）使用 electron-log 默认实例，
 *    日志同时输出到控制台与 `userData/logs/main.log`。
 * 2. Worker 线程 / 非主进程上下文使用 `electron-log/node` 子入口
 *    （纯 Node 实现，不依赖 electron 主进程模块，避免 worker 中 require('electron') 抛错），
 *    输出到控制台与临时文件。
 * 3. 对外暴露的 `logger` 接口保持向后兼容：
 *       logger.info(message, data?)
 *       logger.warn(message, data?)
 *       logger.error(message, data?)
 *    现有所有调用方（services / ipc / worker）无需改动。
 */

type LogLevel = 'error' | 'warn' | 'info' | 'verbose' | 'debug' | 'silly'

interface ElectronLogInstance {
  info(...params: unknown[]): void
  warn(...params: unknown[]): void
  error(...params: unknown[]): void
  verbose(...params: unknown[]): void
  debug(...params: unknown[]): void
  silly(...params: unknown[]): void
  transports: {
    file: {
      level: string | false
      maxSize?: number
      format?: string
      fileName?: string
      resolvePathFn?: () => string
    }
    console: {
      level: string | false
    }
  }
}

let _instance: ElectronLogInstance | null = null

/**
 * 判断当前是否处于 Electron 主进程。
 * 注意：Worker 线程中 require('electron') 会抛错，必须 try/catch 保护，
 * 否则会连带导致 worker 模块加载失败。
 */
function isMainProcess(): boolean {
  // Worker 线程中 process.type 为 'worker'，直接短路，避免无谓地 require('electron') 抛错
  if (typeof process === 'object' && process.type === 'worker') return false
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const electron = require('electron')
    return !!(electron && electron.app)
  } catch {
    return false
  }
}

function createInstance(): ElectronLogInstance {
  if (isMainProcess()) {
    // 主进程：electron-log 默认实例（自动写入 userData/logs）
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const log = require('electron-log') as ElectronLogInstance
    log.transports.file.level = 'info'
    log.transports.file.maxSize = 10 * 1024 * 1024 // 10MB 单文件上限
    log.transports.file.fileName = 'main.log'
    log.transports.file.format = '{y}-{m}-{d} {h}:{i}:{s} [{level}] {text}'
    log.transports.console.level = 'debug'
    return log
  }

  // Worker / 纯 Node 环境：使用 electron-log/node，避免依赖 electron 主进程模块
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const log = require('electron-log/node') as ElectronLogInstance
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const os = require('os')
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const path = require('path')
  log.transports.file.level = 'info'
  log.transports.file.maxSize = 5 * 1024 * 1024
  log.transports.file.format = '{y}-{m}-{d} {h}:{i}:{s} [{level}] {text}'
  log.transports.file.resolvePathFn = () =>
    path.join(os.tmpdir(), 'ai-platform-worker.log')
  log.transports.console.level = 'debug'
  return log
}

function getInstance(): ElectronLogInstance {
  if (!_instance) _instance = createInstance()
  return _instance
}

function emit(level: LogLevel, message: string, data?: unknown): void {
  const log = getInstance()
  if (data !== undefined) {
    log[level](message, data)
  } else {
    log[level](message)
  }
}

/** 兼容项目历史调用：logger 对象（info / warn / error / debug / verbose） */
export const logger = {
  info: (message: string, data?: unknown) => emit('info', message, data),
  warn: (message: string, data?: unknown) => emit('warn', message, data),
  error: (message: string, data?: unknown) => emit('error', message, data),
  debug: (message: string, data?: unknown) => emit('debug', message, data),
  verbose: (message: string, data?: unknown) => emit('verbose', message, data),
}

/**
 * 获取底层 electron-log 实例，便于高级用法，例如：
 *   getLogger().transports.file.getFile()?.path
 */
export function getLogger(): ElectronLogInstance {
  return getInstance()
}

/**
 * 兼容旧的 log(level, message, data) 写法（如有残留引用）。
 */
export function log(level: string, message: string, data?: unknown): void {
  const allowed: LogLevel[] = ['error', 'warn', 'info', 'debug', 'verbose', 'silly']
  const lvl = (allowed.includes(level as LogLevel) ? level : 'info') as LogLevel
  emit(lvl, message, data)
}

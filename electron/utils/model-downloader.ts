import { app } from 'electron'
import fs from 'fs'
import path from 'path'
import { logger } from './logger'

/**
 * Embedding 模型下载器。
 *
 * Transformers.js v3 默认将模型缓存到 HuggingFace 默认缓存目录。
 * 为了在 Electron 打包环境中正常工作，我们将缓存目录设置到 userData/models。
 */

/** 模型缓存目录路径 */
export function getModelCacheDir(): string {
  const dir = path.join(app.getPath('userData'), 'models')
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
  }
  return dir
}

/**
 * 默认使用的 Embedding 模型 ID。
 * Xenova/all-MiniLM-L6-v2 — 384 维，模型大小约 23MB。
 */
export const DEFAULT_EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2'

/** 模型维度 */
export const EMBEDDING_DIMENSION = 384

/**
 * 设置 Transformers.js 缓存目录的环境变量。
 * 在 Worker 启动前调用，确保模型下载到正确的位置。
 */
export function configureModelCache(): void {
  const cacheDir = getModelCacheDir()
  // Transformers.js 通过 env.cacheDir 配置缓存路径
  process.env.TRANSFORMERS_CACHE = cacheDir
  process.env.HF_HOME = cacheDir
  logger.info('[ModelDownloader] 模型缓存目录已配置', { cacheDir })
}

/**
 * 检查模型是否已下载到本地缓存。
 * Transformers.js 下载后会创建以模型名命名的目录。
 */
export function isModelDownloaded(modelName: string = DEFAULT_EMBEDDING_MODEL): boolean {
  const cacheDir = getModelCacheDir()
  const modelDir = path.join(cacheDir, ...modelName.split('/'))
  return fs.existsSync(modelDir) && fs.readdirSync(modelDir).length > 0
}

/**
 * 获取模型下载进度信息（供 IPC 推送给 renderer 显示进度条）。
 * 当前实现返回简单的文件大小统计。
 */
export function getModelCacheSize(modelName: string = DEFAULT_EMBEDDING_MODEL): number {
  const cacheDir = getModelCacheDir()
  const modelDir = path.join(cacheDir, ...modelName.split('/'))
  if (!fs.existsSync(modelDir)) return 0

  let totalSize = 0
  const walk = (dir: string): void => {
    const items = fs.readdirSync(dir)
    for (const item of items) {
      const fullPath = path.join(dir, item)
      const stat = fs.statSync(fullPath)
      if (stat.isDirectory()) {
        walk(fullPath)
      } else {
        totalSize += stat.size
      }
    }
  }
  try {
    walk(modelDir)
  } catch {
    return 0
  }
  return totalSize
}

import { Worker } from 'worker_threads'
import path from 'path'
import { app } from 'electron'
import { logger } from '../utils/logger'
import { DEFAULT_EMBEDDING_MODEL, EMBEDDING_DIMENSION, getModelCacheDir } from '../utils/model-downloader'

/**
 * EmbeddingService — 管理 Worker Thread 生命周期，提供 embed / embedBatch 接口。
 *
 * 设计：
 * - Worker 在首次调用时懒加载（lazy spawn）
 * - 通过 postMessage 与 Worker 通信，使用请求 ID 匹配响应
 * - 支持 embed（单文本）和 embedBatch（批量文本）
 */

interface PendingRequest {
  resolve: (value: number[] | number[][]) => void
  reject: (reason: Error) => void
  isBatch: boolean
}

class EmbeddingServiceClass {
  private worker: Worker | null = null
  private isInitialized = false
  private initPromise: Promise<void> | null = null
  private pendingRequests = new Map<string, PendingRequest>()
  private requestCounter = 0

  /** 维度 */
  readonly dimension = EMBEDDING_DIMENSION

  /**
   * 确保 Worker 已初始化（首次调用时懒加载）。
   */
  async ensureInitialized(): Promise<void> {
    if (this.isInitialized && this.worker) return
    if (this.initPromise) return this.initPromise

    this.initPromise = this.initWorker()
    return this.initPromise
  }

  /**
   * 初始化 Worker Thread。
   */
  private async initWorker(): Promise<void> {
    try {
      const workerPath = path.join(__dirname, 'embedding.worker.js')
      const cacheDir = getModelCacheDir()

      this.worker = new Worker(workerPath, {
        workerData: {
          modelName: DEFAULT_EMBEDDING_MODEL,
          cacheDir,
        },
      })

      // 监听 Worker 消息
      this.worker.on('message', (msg: { type: string; id: string; vector?: number[]; vectors?: number[][]; error?: string }) => {
        const pending = this.pendingRequests.get(msg.id)
        if (!pending) return

        this.pendingRequests.delete(msg.id)

        if (msg.type === 'error') {
          pending.reject(new Error(msg.error || 'Embedding worker error'))
        } else if (msg.type === 'ready') {
          // init 完成的 ready 消息（通过 pending 处理）
          pending.resolve([])
        } else if (msg.type === 'result') {
          if (pending.isBatch) {
            pending.resolve(msg.vectors || [])
          } else {
            pending.resolve(msg.vector || [])
          }
        }
      })

      this.worker.on('error', (err: Error) => {
        logger.error('[EmbeddingService] Worker 错误', { error: err.message })
        // 拒绝所有 pending 请求
        for (const [id, pending] of this.pendingRequests) {
          pending.reject(err)
          this.pendingRequests.delete(id)
        }
        this.isInitialized = false
        this.worker = null
      })

      this.worker.on('exit', (code: number) => {
        logger.info('[EmbeddingService] Worker 退出', { code })
        if (code !== 0) {
          this.isInitialized = false
          this.worker = null
        }
      })

      // 发送 init 消息并等待 ready
      await this.sendRequest('init', false, undefined)

      this.isInitialized = true
      logger.info('[EmbeddingService] Worker 初始化完成')
    } catch (err) {
      logger.error('[EmbeddingService] Worker 初始化失败', { error: (err as Error).message })
      throw err
    }
  }

  /**
   * 发送请求到 Worker 并等待响应。
   */
  private sendRequest(type: 'init' | 'embed' | 'embedBatch', isBatch: boolean, data: { text?: string; texts?: string[] }): Promise<number[] | number[][]> {
    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('Worker 未初始化'))
        return
      }

      const id = `req-${++this.requestCounter}`
      this.pendingRequests.set(id, { resolve, reject, isBatch })

      this.worker.postMessage({
        type,
        id,
        text: data.text,
        texts: data.texts,
      })

      // 超时处理（30秒）
      setTimeout(() => {
        if (this.pendingRequests.has(id)) {
          this.pendingRequests.delete(id)
          reject(new Error('Embedding 请求超时（30s）'))
        }
      }, 30000)
    })
  }

  /**
   * 对单个文本进行 Embedding。
   */
  async embed(text: string): Promise<number[]> {
    await this.ensureInitialized()
    const result = await this.sendRequest('embed', false, { text })
    return result as number[]
  }

  /**
   * 对多个文本批量 Embedding。
   */
  async embedBatch(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return []
    await this.ensureInitialized()
    const result = await this.sendRequest('embedBatch', true, { texts })
    return result as number[][]
  }

  /**
   * 终止 Worker。
   */
  terminate(): void {
    if (this.worker) {
      this.worker.terminate()
      this.worker = null
      this.isInitialized = false
      this.initPromise = null
      this.pendingRequests.clear()
      logger.info('[EmbeddingService] Worker 已终止')
    }
  }
}

/** Embedding 服务单例 */
export const embeddingService = new EmbeddingServiceClass()

import { parentPort, workerData } from 'worker_threads'
import { logger } from '../utils/logger'

/**
 * Embedding Worker — 在 Worker Thread 中加载 Transformers.js，执行 Embedding 推理。
 *
 * 消息协议：
 * - 请求: { type: 'init' | 'embed' | 'embedBatch', id: string, text?: string, texts?: string[] }
 * - 响应: { type: 'ready' | 'result' | 'error', id: string, vector?: number[], vectors?: number[][], error?: string }
 */

interface WorkerRequest {
  type: 'init' | 'embed' | 'embedBatch'
  id: string
  text?: string
  texts?: string[]
}

interface WorkerResponse {
  type: 'ready' | 'result' | 'error'
  id: string
  vector?: number[]
  vectors?: number[][]
  error?: string
}

/** 模型名称 */
const MODEL_NAME = (workerData?.modelName as string) || 'Xenova/all-MiniLM-L6-v2'

/** Transformers.js pipeline 实例 */
let pipeline: ((text: string | string[], options: { pooling: 'mean'; normalize: boolean }) => Promise<{ data: number[] | number[][] }>) | null = null

/**
 * 加载模型 — 首次调用时下载/缓存模型。
 */
async function loadModel(): Promise<void> {
  if (pipeline) return

  try {
    // 动态导入 Transformers.js（避免在未安装时崩溃）
    const { pipeline: createPipeline, env } = await import('@huggingface/transformers')

    // 配置缓存目录
    if (workerData?.cacheDir) {
      env.cacheDir = workerData.cacheDir
    }
    // 允许远程下载
    env.allowLocalModels = false

    logger.info('[EmbeddingWorker] 正在加载模型', { modelName: MODEL_NAME })

    // 创建 feature-extraction pipeline
    pipeline = await createPipeline('feature-extraction', MODEL_NAME) as typeof pipeline

    logger.info('[EmbeddingWorker] 模型加载完成')
  } catch (err) {
    logger.error('[EmbeddingWorker] 模型加载失败', { error: (err as Error).message })
    throw err
  }
}

/**
 * 对单个文本进行 Embedding。
 */
async function embed(text: string): Promise<number[]> {
  if (!pipeline) await loadModel()

  const output = await pipeline!(text, { pooling: 'mean', normalize: true })
  // Transformers.js v3 返回 Tensor，取 data 数组
  const data = output.data
  return Array.from(data as number[])
}

/**
 * 对多个文本批量 Embedding。
 */
async function embedBatch(texts: string[]): Promise<number[][]> {
  if (!pipeline) await loadModel()

  const output = await pipeline!(texts, { pooling: 'mean', normalize: true })
  const data = output.data

  // 判断返回的是扁平数组还是嵌套数组
  const dim = 384 // all-MiniLM-L6-v2 维度
  const flat = Array.from(data as number[])

  if (flat.length === dim * texts.length) {
    // 扁平数组，需要重排
    const result: number[][] = []
    for (let i = 0; i < texts.length; i++) {
      result.push(flat.slice(i * dim, (i + 1) * dim))
    }
    return result
  }

  // 已经是嵌套数组
  return data as unknown as number[][]
}

/**
 * 消息处理循环
 */
if (parentPort) {
  parentPort.on('message', async (req: WorkerRequest) => {
    const send = (res: WorkerResponse) => parentPort!.postMessage(res)

    try {
      if (req.type === 'init') {
        await loadModel()
        send({ type: 'ready', id: req.id })
      } else if (req.type === 'embed') {
        const vector = await embed(req.text || '')
        send({ type: 'result', id: req.id, vector })
      } else if (req.type === 'embedBatch') {
        const vectors = await embedBatch(req.texts || [])
        send({ type: 'result', id: req.id, vectors })
      }
    } catch (err) {
      send({ type: 'error', id: req.id, error: (err as Error).message })
    }
  })
}

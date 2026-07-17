import type { AIModelConfig, ChatAttachment, MessageReference } from '@/types'
import { modelAPI } from '@/api/modules/model.api'

/**
 * AI 流式请求内容部分（OpenAI 兼容格式）。
 */
export type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

/**
 * 流式配置参数。
 */
export interface StreamConfig {
  /** 模型配置 */
  modelConfig: AIModelConfig
  /** 已解密的 API Key */
  apiKey: string
  /** 消息列表（OpenAI 格式） */
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string | ContentPart[] }>
  /** 是否启用思考链 */
  enableReasoning?: boolean
  /** AbortController 信号（用于停止生成） */
  signal?: AbortSignal
}

/**
 * 流式返回的 chunk。
 */
export interface StreamChunk {
  type: 'content' | 'thinking' | 'error' | 'done'
  text: string
}

/**
 * AIService — Renderer 层 LLM 流式请求封装。
 *
 * 设计要点：
 * - API Key 通过 IPC 从主进程 safeStorage 解密获取，内存缓存不持久化
 * - 使用 fetch + ReadableStream 处理 SSE 流式响应
 * - RAG 上下文注入（Top-K=5，不超过 maxTokens 的 30%）
 */
class AIServiceClass {
  /** apiKey 内存缓存：modelId → apiKey */
  private apiKeyCache = new Map<string, string>()

  /**
   * 获取模型的 API Key（通过 IPC 从主进程解密）。
   * 结果缓存在内存中，不持久化。
   */
  async getApiKey(modelId: string): Promise<string> {
    if (this.apiKeyCache.has(modelId)) {
      return this.apiKeyCache.get(modelId)!
    }
    const apiKey = await modelAPI.getApiKey(modelId)
    if (apiKey) {
      this.apiKeyCache.set(modelId, apiKey)
      return apiKey
    }
    return ''
  }

  /** 清除 apiKey 内存缓存 */
  clearApiKeyCache(): void {
    this.apiKeyCache.clear()
  }

  /**
   * 构建 RAG 注入后的消息列表。
   *
   * @param systemPrompt 系统 Prompt
   * @param history      历史消息
   * @param ragResults   RAG 检索结果
   * @param userContent  用户当前输入
   * @returns OpenAI 格式消息数组
   */
  buildMessagesWithRAG(
    systemPrompt: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>,
    ragResults: MessageReference[],
    userContent: string,
  ): Array<{ role: 'system' | 'user' | 'assistant'; content: string }> {
    let augmentedSystem = systemPrompt

    // 注入 RAG 上下文
    if (ragResults.length > 0) {
      const contextParts = ragResults.map((r, i) =>
        `[${i + 1}] 来源: ${r.documentTitle}\n内容: ${r.content}`
      )
      augmentedSystem = `${systemPrompt}\n\n以下是与用户问题相关的知识库内容，请参考回答：\n\n${contextParts.join('\n\n---\n\n')}`
    }

    return [
      { role: 'system' as const, content: augmentedSystem },
      ...history,
      { role: 'user' as const, content: userContent },
    ]
  }

  /**
   * 构建视觉消息内容（多模态）。
   *
   * @param text       文本内容
   * @param attachments 图片附件
   * @returns OpenAI 格式的 content 数组
   */
  buildVisionContent(text: string, attachments: ChatAttachment[]): ContentPart[] {
    const parts: ContentPart[] = [{ type: 'text', text }]

    for (const att of attachments) {
      if (att.type === 'image') {
        parts.push({
          type: 'image_url',
          image_url: {
            url: `data:${att.mimeType};base64,${att.base64}`,
          },
        })
      }
    }

    return parts
  }

  /**
   * 流式生成 — 向 LLM API 发送 SSE 请求并逐 chunk 返回。
   *
   * 使用 async generator 模式，调用方可逐 chunk 消费。
   */
  async *streamGenerate(config: StreamConfig): AsyncGenerator<StreamChunk> {
    const { modelConfig, apiKey, messages, enableReasoning = false, signal } = config

    if (!modelConfig) {
      yield { type: 'error', text: '未配置模型' }
      return
    }
    if (!apiKey) {
      yield { type: 'error', text: `「${modelConfig.name}」未设置 API Key` }
      return
    }

    try {
      const resp = await fetch(`${modelConfig.baseURL}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: modelConfig.model,
          messages,
          temperature: modelConfig.temperature,
          max_tokens: modelConfig.maxTokens,
          stream: true,
          ...(enableReasoning
            ? { reasoning_effort: 'high', thinking: { type: 'enabled' } }
            : {}),
        }),
        signal,
      })

      if (!resp.ok) {
        const errText = await resp.text().catch(() => '')
        if (resp.status === 401) {
          yield { type: 'error', text: 'API Key 无效' }
        } else if (resp.status === 429) {
          yield { type: 'error', text: '请求频率过高' }
        } else {
          yield { type: 'error', text: `API 错误 (${resp.status}): ${errText.slice(0, 200)}` }
        }
        return
      }

      const reader = resp.body?.getReader()
      if (!reader) {
        yield { type: 'error', text: '无法读取流' }
        return
      }

      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || !trimmed.startsWith('data:')) continue
          const data = trimmed.slice(5).trim()
          if (data === '[DONE]') {
            yield { type: 'done', text: '' }
            return
          }
          try {
            const json = JSON.parse(data)
            const delta = json.choices?.[0]?.delta
            if (!delta) continue
            if (delta.reasoning_content) {
              yield { type: 'thinking', text: delta.reasoning_content }
            }
            if (delta.content) {
              yield { type: 'content', text: delta.content }
            }
          } catch {
            // 忽略解析失败的行
          }
        }
      }

      yield { type: 'done', text: '' }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        yield { type: 'done', text: '' }
        return
      }
      yield { type: 'error', text: `网络请求失败: ${(err as Error).message}` }
    }
  }
}

/** AI 服务单例 */
export const aiService = new AIServiceClass()

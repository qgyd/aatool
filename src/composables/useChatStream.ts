import { ref, type Ref } from 'vue'
import { aiService, type StreamChunk, type ContentPart } from '@/services/ai-service'
import { useModelStore } from '@/stores/useModelStore'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'
import type { AIModelConfig } from '@/types/model'
import type { ChatMessage, ChatAttachment, MessageReference } from '@/types/chat'
import type { VectorSearchResult } from '@/types/knowledge'
import { generateUUID } from '@/utils/uuid'

/**
 * useChatStream — 统一的流式对话入口。
 *
 * 职责：
 * 1. 管理流式状态（isStreaming, streamContent, streamThinking）
 * 2. streamGenerate: 发送消息 → RAG 检索 → AI 流式响应
 * 3. stop: 中止生成
 * 4. regenerate: 重新生成 AI 回复
 *
 * 设计：
 * - ChatPage.vue 仅调用本 composable，不再包含任何流式逻辑
 * - AI fetch 逻辑在 ai-service.ts 中
 * - RAG 检索通过 knowledgeStore 发起
 */
export function useChatStream() {
  const modelStore = useModelStore()
  const knowledgeStore = useKnowledgeStore()

  const isStreaming = ref(false)
  const streamContent = ref('')
  const streamThinking = ref('')

  let abortController: AbortController | null = null

  /**
   * 获取当前选中的模型配置。
   */
  function resolveModel(selectedModelId: string | null): AIModelConfig | null {
    if (selectedModelId) {
      const m = modelStore.list.find(item => item.id === selectedModelId)
      if (m) return m
    }
    // fallback: 默认启用的模型
    const def = modelStore.list.find(m => m.isDefault && m.isActive)
    return def || modelStore.list.find(m => m.isActive) || null
  }

  /**
   * RAG 检索：从知识库中检索与用户输入相关的内容。
   *
   * @param content      用户输入
   * @param knowledgeBaseIds 知识库 ID 列表
   * @param topK        返回数量
   */
  async function performRAG(
    content: string,
    knowledgeBaseIds: string[],
    topK: number = 5,
  ): Promise<MessageReference[]> {
    if (!knowledgeBaseIds || knowledgeBaseIds.length === 0) return []

    try {
      const results: VectorSearchResult[] = await knowledgeStore.vectorSearch({
        query: content,
        knowledgeBaseIds,
        topK,
      })

      return results.map(r => ({
        documentId: r.documentId,
        documentTitle: r.documentTitle,
        chunkId: r.chunkId,
        content: r.content.slice(0, 512),
        score: r.score,
      }))
    } catch {
      return []
    }
  }

  /**
   * 流式生成消息。
   *
   * @param sessionId    会话 ID
   * @param content      用户消息内容
   * @param options      选项 { selectedModelId, attachments, systemPrompt, knowledgeBaseIds, history, enableReasoning, onChunk, onDone, onError }
   */
  async function streamGenerate(
    sessionId: string,
    content: string,
    options: {
      selectedModelId?: string | null
      attachments?: ChatAttachment[]
      systemPrompt?: string
      knowledgeBaseIds?: string[]
      history?: Array<{ role: 'user' | 'assistant'; content: string }>
      enableReasoning?: boolean
      onChunk?: (chunk: StreamChunk) => void
      onDone?: (fullContent: string, fullThinking: string, references: MessageReference[]) => void
      onError?: (msg: string) => void
    },
  ): Promise<void> {
    const {
      selectedModelId = null,
      attachments = [],
      systemPrompt = '你是一个有用的AI助手。',
      knowledgeBaseIds = [],
      history = [],
      enableReasoning = false,
      onChunk,
      onDone,
      onError,
    } = options

    // 解析模型配置
    const modelConfig = resolveModel(selectedModelId)
    if (!modelConfig) {
      onError?.('未配置启用的模型')
      onDone?.('', '', [])
      return
    }

    // 获取 API Key
    const apiKey = await modelStore.getApiKey(modelConfig.id)
    if (!apiKey) {
      onError?.(`「${modelConfig.name}」未设置 API Key`)
      onDone?.('', '', [])
      return
    }

    // RAG 检索
    const references = await performRAG(content, knowledgeBaseIds)

    // 构建消息列表
    const hasAttachments = attachments.length > 0
    const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string | ContentPart[] }> =
      aiService.buildMessagesWithRAG(systemPrompt, history, references, content)

    // 如果有图片附件，使用视觉消息格式
    if (hasAttachments) {
      const lastMsg = messages[messages.length - 1]
      lastMsg.content = aiService.buildVisionContent(content, attachments)
    }

    // 初始化流式状态
    isStreaming.value = true
    streamContent.value = ''
    streamThinking.value = ''

    abortController = new AbortController()

    try {
      for await (const chunk of aiService.streamGenerate({
        modelConfig,
        apiKey,
        messages,
        enableReasoning,
        signal: abortController.signal,
      })) {
        onChunk?.(chunk)

        if (chunk.type === 'content') {
          streamContent.value += chunk.text
        } else if (chunk.type === 'thinking') {
          streamThinking.value += chunk.text
        } else if (chunk.type === 'error') {
          onError?.(chunk.text)
        } else if (chunk.type === 'done') {
          onDone?.(streamContent.value, streamThinking.value, references)
        }
      }
    } catch (err) {
      onError?.(`请求异常: ${(err as Error).message}`)
      onDone?.(streamContent.value, streamThinking.value, references)
    } finally {
      isStreaming.value = false
      abortController = null
    }
  }

  /**
   * 停止生成。
   */
  function stop(): void {
    abortController?.abort()
    abortController = null
    isStreaming.value = false
  }

  /**
   * 重新生成 AI 回复。
   *
   * 逻辑与 streamGenerate 相同，只是历史消息中不包含上一次的 AI 回复。
   */
  async function regenerate(
    sessionId: string,
    userContent: string,
    options: {
      selectedModelId?: string | null
      systemPrompt?: string
      knowledgeBaseIds?: string[]
      history?: Array<{ role: 'user' | 'assistant'; content: string }>
      enableReasoning?: boolean
      onChunk?: (chunk: StreamChunk) => void
      onDone?: (fullContent: string, fullThinking: string, references: MessageReference[]) => void
      onError?: (msg: string) => void
    },
  ): Promise<void> {
    return streamGenerate(sessionId, userContent, options)
  }

  return {
    isStreaming: isStreaming as Readonly<Ref<boolean>>,
    streamContent: streamContent as Readonly<Ref<string>>,
    streamThinking: streamThinking as Readonly<Ref<string>>,
    streamGenerate,
    stop,
    regenerate,
  }
}

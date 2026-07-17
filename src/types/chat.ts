export interface ChatSession {
  id: string
  title: string
  agentId: string | null
  messageCount: number
  isPinned: boolean
  createdAt: string
  updatedAt: string
  lastMessage?: string
}

/** 消息附件（多模态输入） */
export interface ChatAttachment {
  type: 'image'
  base64: string
  mimeType: string
  size: number
  name?: string
}

/** 引用来源（RAG 检索结果） */
export interface MessageReference {
  documentId: string
  documentTitle: string
  chunkId: string
  /** 截取的前 N 字符 */
  content: string
  score: number
}

export interface ChatMessage {
  id: string
  sessionId: string
  role: 'user' | 'assistant' | 'system'
  content: string
  thinkingContent?: string
  tokensUsed: number
  metadata: {
    model?: string
    duration?: number
    /** 引用来源（RAG） */
    references?: MessageReference[]
  }
  /** 消息附件（图片等） */
  attachments?: ChatAttachment[]
  createdAt: string
}

/** 对话搜索结果 */
export interface ChatSearchResult {
  messageId: string
  sessionId: string
  sessionTitle: string
  content: string
  /** 高亮片段 */
  snippet: string
  createdAt: string
  role: string
}

/** 对话搜索请求 */
export interface ChatSearchRequest {
  keyword: string
  /** 不传则全局搜索 */
  sessionId?: string
  /** 默认 50 */
  limit?: number
}

export function isUserMessage(msg: ChatMessage): boolean {
  return msg.role === 'user'
}

export function isAssistantMessage(msg: ChatMessage): boolean {
  return msg.role === 'assistant'
}

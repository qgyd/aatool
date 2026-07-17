export interface Agent {
  id: string
  name: string
  description: string
  avatar: string
  model: string
  systemPrompt: string
  temperature: number
  maxTokens: number
  knowledgeBaseIds: string[]
  tools: string[]
  isActive: boolean
  config: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

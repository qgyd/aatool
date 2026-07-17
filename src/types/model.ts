export type AIProvider = 'deepseek' | 'qianwen' | 'openai' | 'ollama' | 'custom'

export interface AIModelConfig {
  id: string
  name: string
  provider: AIProvider
  baseURL: string
  apiKey: string
  model: string
  temperature: number
  maxTokens: number
  isActive: boolean
  isDefault: boolean
  /** 是否支持视觉（图片）输入 */
  supportsVision: boolean
  config: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export const PROVIDER_OPTIONS: { value: AIProvider; label: string; defaultURL: string; defaultModel: string }[] = [
  { value: 'deepseek', label: 'DeepSeek', defaultURL: 'https://api.deepseek.com', defaultModel: 'deepseek-chat' },
  { value: 'qianwen', label: '通义千问', defaultURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1', defaultModel: 'qwen-plus' },
  { value: 'openai', label: 'OpenAI', defaultURL: 'https://api.openai.com/v1', defaultModel: 'gpt-4o' },
  { value: 'ollama', label: 'Ollama (本地)', defaultURL: 'http://localhost:11434/v1', defaultModel: 'llama3' },
  { value: 'custom', label: '自定义', defaultURL: '', defaultModel: '' },
]

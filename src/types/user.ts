export interface User {
  id: string
  username: string
  avatar: string
  avatarLocal?: string
  email: string
  role: 'user' | 'admin'
  preferences: UserPreferences
  createdAt: string
  updatedAt: string
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system'
  language: 'zh-CN' | 'en'
  fontSize: 'small' | 'medium' | 'large'
  shortcuts: Record<string, string>
}

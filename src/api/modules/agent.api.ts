import { invoke } from '../request'
import type { Agent } from '@/types/agent'

export const agentAPI = {
  list: () => invoke<Agent[]>('agent:list'),

  detail: (id: string) =>
    invoke<Agent>('agent:detail', id),

  create: (data: Partial<Agent>) =>
    invoke<Agent>('agent:create', data),

  update: (id: string, data: Partial<Agent>) =>
    invoke<Agent>('agent:update', id, data),

  remove: (id: string) =>
    invoke<void>('agent:remove', id),
}

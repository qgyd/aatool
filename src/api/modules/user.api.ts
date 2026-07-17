import { invoke } from '../request'
import type { User } from '@/types/user'

export const userAPI = {
  profile: () => invoke<User>('user:profile'),

  updateProfile: (data: Partial<User>) =>
    invoke<User>('user:update-profile', data),
}

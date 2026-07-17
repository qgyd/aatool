<script setup lang="ts">
import type { User } from '@/types/user'
import UserAvatar from './UserAvatar.vue'
import AppCard from '@common/AppCard.vue'

defineProps<{ user: User }>()
defineEmits<{ 'upload-avatar': [file: File] }>()
</script>

<template>
  <AppCard class="user-info-card">
    <div class="user-info-card__body">
      <UserAvatar :src="user.avatar" :username="user.username" :size="72" @upload="file => $emit('upload-avatar', file)" />
      <div class="user-info-card__details">
        <h3>{{ user.username }}</h3>
        <p>{{ user.email || '未设置邮箱' }}</p>
        <el-tag size="small">{{ user.role === 'admin' ? '管理员' : '用户' }}</el-tag>
      </div>
    </div>
  </AppCard>
</template>

<style lang="scss" scoped>
.user-info-card__body {
  @include flex-center;
  flex-direction: column;
  gap: $spacing-md;
  text-align: center;
}

.user-info-card__details {
  h3 { font-size: $font-size-lg; font-weight: $font-weight-semibold; margin-bottom: 4px; }
  p { font-size: $font-size-sm; color: var(--color-text-secondary); margin-bottom: $spacing-sm; }
}
</style>

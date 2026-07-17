<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useKnowledgeStore } from '@/stores/useKnowledgeStore'
import { useAgentStore } from '@/stores/useAgentStore'
import { useChatStore } from '@/stores/useChatStore'
import AppCard from '@common/AppCard.vue'

const router = useRouter()
const knowledgeStore = useKnowledgeStore()
const agentStore = useAgentStore()
const chatStore = useChatStore()

const appVersion = ref('1.0.0')

const stats = ref([
  { label: '知识库', value: 0, icon: 'Reading', color: '#6366F1', path: '/knowledge' },
  { label: '智能体', value: 0, icon: 'Cpu', color: '#22C55E', path: '/agent' },
  { label: '对话会话', value: 0, icon: 'ChatDotRound', color: '#F59E0B', path: '/chat' },
])

onMounted(async () => {
  try {
    await Promise.all([
      knowledgeStore.fetchList({ page: 1, pageSize: 1 }),
      agentStore.fetchList(),
      chatStore.fetchSessions({ page: 1, pageSize: 1 }),
    ])
  } catch { /* IPC 不可用时的降级 */ }

  stats.value[0].value = knowledgeStore.pagination.total
  stats.value[1].value = agentStore.list.length
  stats.value[2].value = chatStore.sessions.length
})

function navigate(path: string) {
  router.push(path)
}
</script>

<template>
  <div class="home-page">
    <div class="home-page__hero">
      <h1>AI 智能平台</h1>
      <p>知识库 · 智能体 · AI 对话 — 一站式 AI 工作台</p>
      <el-tag size="small" type="info">v{{ appVersion }}</el-tag>
    </div>

    <div class="home-page__stats">
      <AppCard
        v-for="stat in stats"
        :key="stat.label"
        class="home-page__stat-card"
        clickable
        @click="navigate(stat.path)"
      >
        <div class="home-stat">
          <el-icon :size="28" :color="stat.color">
            <component :is="stat.icon" />
          </el-icon>
          <div class="home-stat__info">
            <span class="home-stat__value">{{ stat.value }}</span>
            <span class="home-stat__label">{{ stat.label }}</span>
          </div>
        </div>
      </AppCard>
    </div>

    <div class="home-page__quick">
      <h3>快速开始</h3>
      <div class="home-page__quick-grid">
        <div class="home-quick" @click="router.push('/knowledge/list')">
          <el-icon :size="20" color="#6366F1"><Upload /></el-icon>
          <span>上传知识文档</span>
        </div>
        <div class="home-quick" @click="router.push('/agent/list')">
          <el-icon :size="20" color="#22C55E"><Plus /></el-icon>
          <span>创建智能体</span>
        </div>
        <div class="home-quick" @click="router.push('/chat')">
          <el-icon :size="20" color="#F59E0B"><ChatDotRound /></el-icon>
          <span>开始新对话</span>
        </div>
        <div class="home-quick" @click="router.push('/user/profile')">
          <el-icon :size="20" color="#3B82F6"><User /></el-icon>
          <span>用户设置</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style lang="scss" scoped>
.home-page {
  max-width: 720px;
  margin: 0 auto;
  padding: $spacing-xl 0;

  &__hero {
    text-align: center;
    margin-bottom: $spacing-2xl;

    h1 {
      font-size: $font-size-3xl;
      font-weight: $font-weight-bold;
      color: var(--color-text-primary);
      margin-bottom: $spacing-sm;
    }

    p {
      font-size: $font-size-md;
      color: var(--color-text-secondary);
    }
  }

  &__stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: $spacing-md;
    margin-bottom: $spacing-2xl;
  }

  &__stat-card {
    cursor: pointer;
    transition: transform 0.15s;

    &:hover {
      transform: translateY(-2px);
    }
  }

  &__quick {
    h3 {
      font-size: $font-size-md;
      font-weight: $font-weight-semibold;
      margin-bottom: $spacing-md;
    }

    &-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: $spacing-sm;
    }
  }
}

.home-stat {
  @include flex-center;
  gap: $spacing-md;

  &__info {
    display: flex;
    flex-direction: column;
  }

  &__value {
    font-size: $font-size-2xl;
    font-weight: $font-weight-bold;
    color: var(--color-text-primary);
    line-height: 1.2;
  }

  &__label {
    font-size: $font-size-sm;
    color: var(--color-text-secondary);
  }
}

.home-quick {
  @include flex-center;
  gap: $spacing-sm;
  padding: $spacing-md;
  border: 1px solid var(--color-border);
  border-radius: $radius-base;
  cursor: pointer;
  transition: all 0.15s;
  font-size: $font-size-sm;
  color: var(--color-text-primary);

  &:hover {
    border-color: $color-primary;
    background-color: rgba($color-primary, 0.05);
  }
}
</style>

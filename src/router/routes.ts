import type { RouteRecordRaw } from 'vue-router'
import AppLayout from '@/layout/AppLayout.vue'

export const routes: RouteRecordRaw[] = [
  // Onboarding 独立路由（不在 AppLayout 内，全屏）
  {
    path: '/onboarding',
    name: 'Onboarding',
    component: () => import('@/views/onboarding/OnboardingPage.vue'),
    meta: { title: '初始设置' },
  },
  {
    path: '/',
    component: AppLayout,
    redirect: '/home',
    children: [
      {
        path: 'home',
        name: 'Home',
        component: () => import('@/views/HomeView.vue'),
        meta: { title: '首页', icon: 'HomeFilled' },
      },
      {
        path: 'knowledge',
        name: 'Knowledge',
        redirect: '/knowledge/list',
        meta: { title: '知识库', icon: 'Reading' },
        children: [
          {
            path: 'list',
            name: 'KnowledgeList',
            component: () => import('@/views/knowledge/KnowledgeListPage.vue'),
            meta: { title: '知识库列表' },
          },
          {
            path: ':id',
            name: 'KnowledgeDetail',
            component: () => import('@/views/knowledge/KnowledgeDetailPage.vue'),
            meta: { title: '知识库详情' },
          },
        ],
      },
      {
        path: 'agent',
        name: 'Agent',
        redirect: '/agent/list',
        meta: { title: '智能体', icon: 'Cpu' },
        children: [
          {
            path: 'list',
            name: 'AgentList',
            component: () => import('@/views/agent/AgentListPage.vue'),
            meta: { title: '智能体列表' },
          },
          {
            path: ':id',
            name: 'AgentDetail',
            component: () => import('@/views/agent/AgentDetailPage.vue'),
            meta: { title: '智能体详情' },
          },
        ],
      },
      {
        path: 'chat',
        name: 'Chat',
        component: () => import('@/views/chat/ChatPage.vue'),
        meta: { title: 'AI 对话', icon: 'ChatDotRound' },
      },
      {
        path: 'chat/:sessionId',
        name: 'ChatSession',
        component: () => import('@/views/chat/ChatPage.vue'),
        meta: { title: '对话' },
      },
      {
        path: 'user',
        name: 'User',
        redirect: '/user/profile',
        meta: { title: '用户', icon: 'User' },
        children: [
          {
            path: 'profile',
            name: 'UserProfile',
            component: () => import('@/views/user/UserProfilePage.vue'),
            meta: { title: '个人资料' },
          },
          {
            path: 'settings',
            name: 'UserSettings',
            component: () => import('@/views/user/UserSettingsPage.vue'),
            meta: { title: '设置' },
          },
          {
            path: 'models',
            name: 'ModelSettings',
            component: () => import('@/views/user/ModelSettingsPage.vue'),
            meta: { title: '模型配置' },
          },
        ],
      },
    ],
  },
]

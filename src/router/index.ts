import { createRouter, createWebHashHistory } from 'vue-router'
import { routes } from './routes'

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

router.beforeEach((to, _from, next) => {
  // Onboarding 路由始终允许访问
  if (to.path === '/onboarding') {
    next()
    return
  }

  // 其他路由正常放行（onboarding 检测在组件中处理）
  next()
})

router.afterEach(to => {
  document.title = `${to.meta.title || 'AI 智能平台'} | AI Platform`
})

export default router

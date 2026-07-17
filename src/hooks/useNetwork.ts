import { ref } from 'vue'

/**
 * 共享的网络状态（单例）。
 *
 * 基于浏览器 / Electron 的 navigator.onLine + online / offline 事件，
 * 用于决定头像等远程资源展示时是否走远程 url，还是回退到本地 base64。
 *
 * 说明：
 * - navigator.onLine 在 Electron 中随操作系统网络状态实时更新，并触发 online/offline 事件。
 * - 仅做“是否有网”的快速判断；若“有网但 CDN 不可达”，由组件内 <img> 的 @error 兜底。
 */
const online = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

let listenersRegistered = false

function handleOnline() {
  online.value = true
}
function handleOffline() {
  online.value = false
}

function ensureListeners() {
  if (listenersRegistered || typeof window === 'undefined') return
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
  listenersRegistered = true
}

export function useNetwork() {
  ensureListeners()
  return { online }
}

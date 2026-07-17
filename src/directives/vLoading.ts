import type { Directive, DirectiveBinding } from 'vue'

interface LoadingElement extends HTMLElement {
  _loadingInstance?: HTMLDivElement
}

const vLoading: Directive<LoadingElement> = {
  mounted(el: LoadingElement, binding: DirectiveBinding) {
    if (binding.value) showLoading(el)
  },
  updated(el: LoadingElement, binding: DirectiveBinding) {
    if (binding.value !== binding.oldValue) {
      binding.value ? showLoading(el) : hideLoading(el)
    }
  },
  unmounted(el: LoadingElement) {
    hideLoading(el)
  },
}

function showLoading(el: LoadingElement) {
  if (el._loadingInstance) return
  const mask = document.createElement('div')
  mask.className = 'v-loading-mask'
  mask.innerHTML = '<div class="v-loading-spinner"><div></div><div></div><div></div></div>'
  Object.assign(mask.style, {
    position: 'absolute',
    top: '0',
    left: '0',
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.6)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: '2000',
    borderRadius: 'inherit',
  })
  el.style.position = el.style.position || 'relative'
  el.appendChild(mask)
  el._loadingInstance = mask
}

function hideLoading(el: LoadingElement) {
  if (el._loadingInstance) {
    el._loadingInstance.remove()
    el._loadingInstance = undefined
  }
}

export default vLoading

import type { Directive, DirectiveBinding } from 'vue'

interface ClickOutsideElement extends HTMLElement {
  _clickOutsideHandler?: (e: MouseEvent) => void
}

const vClickOutside: Directive<ClickOutsideElement> = {
  mounted(el: ClickOutsideElement, binding: DirectiveBinding) {
    const handler = (e: MouseEvent) => {
      if (!el.contains(e.target as Node)) {
        binding.value(e)
      }
    }
    el._clickOutsideHandler = handler
    document.addEventListener('click', handler, true)
  },
  unmounted(el: ClickOutsideElement) {
    if (el._clickOutsideHandler) {
      document.removeEventListener('click', el._clickOutsideHandler, true)
      el._clickOutsideHandler = undefined
    }
  },
}

export default vClickOutside

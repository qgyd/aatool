import type { Directive, DirectiveBinding } from 'vue'

const vTooltip: Directive<HTMLElement> = {
  mounted(el: HTMLElement, binding: DirectiveBinding) {
    el.setAttribute('title', binding.value ?? '')
  },
  updated(el: HTMLElement, binding: DirectiveBinding) {
    el.setAttribute('title', binding.value ?? '')
  },
}

export default vTooltip

import { ref, onMounted, onUnmounted, type Ref } from 'vue'

export function useResize(target?: Ref<HTMLElement | null> | string) {
  const width = ref(0)
  const height = ref(0)
  let observer: ResizeObserver | null = null

  function getElement(): HTMLElement | null {
    if (!target) return null
    if (typeof target === 'string') return document.querySelector(target)
    return target.value ?? null
  }

  onMounted(() => {
    const el = getElement()
    if (el) {
      width.value = el.clientWidth
      height.value = el.clientHeight
      observer = new ResizeObserver(entries => {
        const entry = entries[0]
        if (entry) {
          width.value = entry.contentRect.width
          height.value = entry.contentRect.height
        }
      })
      observer.observe(el)
    } else if (typeof window !== 'undefined') {
      width.value = window.innerWidth
      height.value = window.innerHeight
      const handler = () => {
        width.value = window.innerWidth
        height.value = window.innerHeight
      }
      window.addEventListener('resize', handler)
      onUnmounted(() => window.removeEventListener('resize', handler))
    }
  })

  onUnmounted(() => {
    observer?.disconnect()
  })

  return { width, height }
}

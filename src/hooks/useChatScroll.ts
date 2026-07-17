import { ref, nextTick, type Ref } from 'vue'

export function useChatScroll() {
  const containerRef: Ref<HTMLElement | null> = ref(null)
  const isAtBottom = ref(true)

  function scrollToBottom(smooth = true) {
    nextTick(() => {
      const el = containerRef.value
      if (!el) return
      el.scrollTo({
        top: el.scrollHeight,
        behavior: smooth ? 'smooth' : 'instant',
      })
      isAtBottom.value = true
    })
  }

  function checkIfAtBottom() {
    const el = containerRef.value
    if (!el) return
    const threshold = 60
    isAtBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < threshold
  }

  return { containerRef, isAtBottom, scrollToBottom, checkIfAtBottom }
}

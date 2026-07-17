import { ref, readonly } from 'vue'

export function useStreaming() {
  const content = ref('')
  const thinking = ref('')
  const isStreaming = ref(false)

  function consume(chunk: string) {
    content.value += chunk
  }

  function consumeThinking(chunk: string) {
    thinking.value += chunk
  }

  function start() {
    isStreaming.value = true
  }

  function finish() {
    isStreaming.value = false
  }

  function reset() {
    content.value = ''
    thinking.value = ''
    isStreaming.value = false
  }

  return {
    content: readonly(content),
    thinking: readonly(thinking),
    isStreaming: readonly(isStreaming),
    consume,
    consumeThinking,
    start,
    finish,
    reset,
  }
}

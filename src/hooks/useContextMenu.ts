import { ref } from 'vue'

export function useContextMenu() {
  const visible = ref(false)
  const position = ref({ x: 0, y: 0 })

  function open(event: MouseEvent) {
    event.preventDefault()
    visible.value = true
    position.value = { x: event.clientX, y: event.clientY }
  }

  function close() {
    visible.value = false
  }

  return { visible, position, open, close }
}

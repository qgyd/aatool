import { onMounted, onUnmounted } from 'vue'

type KeyHandler = (e: KeyboardEvent) => void
type Shortcut = { key: string; ctrl?: boolean; shift?: boolean; alt?: boolean; handler: KeyHandler }

export function useKeyboard() {
  const shortcuts = new Map<string, Shortcut>()

  function register(shortcut: Shortcut) {
    const id = `${shortcut.ctrl ? 'C-' : ''}${shortcut.shift ? 'S-' : ''}${shortcut.key}`
    shortcuts.set(id, shortcut)
  }

  function unregister(shortcut: Shortcut) {
    const id = `${shortcut.ctrl ? 'C-' : ''}${shortcut.shift ? 'S-' : ''}${shortcut.key}`
    shortcuts.delete(id)
  }

  function handleKeydown(e: KeyboardEvent) {
    for (const [, s] of shortcuts) {
      const keyMatch = e.key.toLowerCase() === s.key.toLowerCase()
      const ctrlMatch = !!s.ctrl === (e.ctrlKey || e.metaKey)
      const shiftMatch = !!s.shift === e.shiftKey
      if (keyMatch && ctrlMatch && shiftMatch) {
        e.preventDefault()
        s.handler(e)
        return
      }
    }
  }

  onMounted(() => document.addEventListener('keydown', handleKeydown))
  onUnmounted(() => document.removeEventListener('keydown', handleKeydown))

  return { register, unregister }
}

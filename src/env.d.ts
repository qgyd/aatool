/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<object, object, unknown>
  export default component
}

declare global {
  interface Window {
    electronAPI: {
      invoke: <T = unknown>(channel: string, ...args: unknown[]) => Promise<T>
      onStreamChunk: (callback: (chunk: string) => void) => () => void
      onUpdateAvailable: (callback: (info: unknown) => void) => () => void
      onUpdateProgress: (callback: (progress: number) => void) => () => void
      on: (channel: string, callback: (...args: unknown[]) => void) => () => void
    }
  }
}

export {}

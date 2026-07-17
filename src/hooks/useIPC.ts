export function useIPC() {
  async function invoke<T = unknown>(channel: string, ...args: unknown[]): Promise<T> {
    if (!window.electronAPI) {
      throw new Error('[useIPC] electronAPI 不可用，请在 Electron 环境中运行')
    }
    return window.electronAPI.invoke(channel, ...args) as Promise<T>
  }

  function on(channel: string, callback: (...args: unknown[]) => void) {
    if (!window.electronAPI) {
      throw new Error('[useIPC] electronAPI 不可用，请在 Electron 环境中运行')
    }
    return window.electronAPI.on(channel, callback)
  }

  return { invoke, on }
}

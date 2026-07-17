import { ElMessageBox } from 'element-plus'

export function useConfirm() {
  async function confirm(
    message: string,
    title = '提示',
    options?: { confirmText?: string; cancelText?: string; type?: 'warning' | 'info' | 'error' },
  ): Promise<boolean> {
    try {
      await ElMessageBox.confirm(message, title, {
        confirmButtonText: options?.confirmText ?? '确定',
        cancelButtonText: options?.cancelText ?? '取消',
        type: options?.type ?? 'warning',
      })
      return true
    } catch {
      return false
    }
  }

  return { confirm }
}

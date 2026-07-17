import { ElMessage, ElNotification } from 'element-plus'

export function useMessage() {
  function success(msg: string) {
    ElMessage.success(msg)
  }

  function error(msg: string) {
    ElMessage.error(msg)
  }

  function warning(msg: string) {
    ElMessage.warning(msg)
  }

  function info(msg: string) {
    ElMessage.info(msg)
  }

  function notify(title: string, message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') {
    ElNotification({ title, message, type })
  }

  return { success, error, warning, info, notify }
}

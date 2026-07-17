import { invoke } from '../request'

export const appAPI = {
  /** 导出数据备份 */
  exportData: () => invoke<{ success: boolean; path?: string; error?: string }>('app:export-data'),

  /** 导入数据备份 */
  importData: () => invoke<{ success: boolean; error?: string }>('app:import-data'),

  /** 检测是否需要首次引导 */
  checkOnboarding: () => invoke<{ needsOnboarding: boolean }>('app:check-onboarding'),

  /** 获取应用版本 */
  getVersion: () => invoke<string>('app:get-version'),

  /** 安装更新 */
  installUpdate: () => invoke<void>('app:install-update'),
}

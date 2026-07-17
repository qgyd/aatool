import { autoUpdater } from 'electron-updater'
import { BrowserWindow } from 'electron'
import { updateConfig } from './config'

export function initUpdater(): void {
  autoUpdater.setFeedURL(updateConfig.feedUrl)
  autoUpdater.autoDownload = updateConfig.autoDownload
  autoUpdater.allowDowngrade = updateConfig.allowDowngrade

  autoUpdater.on('checking-for-update', () => {
    console.log('[Updater] 正在检查更新...')
  })

  autoUpdater.on('update-available', info => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.webContents.send('app:update-available', info)
  })

  autoUpdater.on('update-not-available', () => {
    console.log('[Updater] 当前已是最新版本')
  })

  autoUpdater.on('download-progress', progress => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.webContents.send('app:update-progress', progress.percent)
  })

  autoUpdater.on('update-downloaded', () => {
    const win = BrowserWindow.getFocusedWindow()
    if (win) win.webContents.send('app:update-downloaded')
  })

  autoUpdater.on('error', error => {
    console.error('[Updater] 更新出错:', error.message)
  })

  setTimeout(() => {
    autoUpdater.checkForUpdatesAndNotify()
  }, 5000)

  setInterval(() => {
    autoUpdater.checkForUpdates()
  }, updateConfig.checkInterval)
}

export function checkForUpdates(): void {
  autoUpdater.checkForUpdates()
}

export function installUpdate(): void {
  autoUpdater.quitAndInstall()
}

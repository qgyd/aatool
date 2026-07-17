import { ipcMain, dialog, BrowserWindow } from 'electron'
import fs from 'fs'

export function registerFileIPC(): void {
  ipcMain.handle('file:open-dialog', async (_e, options) => {
    const win = BrowserWindow.getFocusedWindow()
    if (!win) return null
    const result = await dialog.showOpenDialog(win, options)
    return result.canceled ? null : result.filePaths
  })

  ipcMain.handle('file:read-text', async (_e, filePath: string) => {
    return fs.readFileSync(filePath, 'utf-8')
  })
}

import { registerKnowledgeIPC } from './knowledge.ipc'
import { registerAgentIPC } from './agent.ipc'
import { registerWorkflowIPC } from './workflow.ipc'
import { registerChatIPC } from './chat.ipc'
import { registerUserIPC } from './user.ipc'
import { registerFileIPC } from './file.ipc'
import { registerModelIPC } from './model.ipc'
import { registerSettingsIPC } from './settings.ipc'
import { registerAppIPC } from './app.ipc'
import { ipcMain, app } from 'electron'
import { setupUploadIPC } from '../utils/uploader'

export function registerAllIPC(): void {
  registerKnowledgeIPC()
  registerAgentIPC()
  registerWorkflowIPC()
  registerChatIPC()
  registerUserIPC()
  registerFileIPC()
  registerModelIPC()
  registerSettingsIPC()
  registerAppIPC()
  setupUploadIPC()

  ipcMain.handle('app:get-version', () => app.getVersion())
  ipcMain.handle('app:install-update', () => {
    app.relaunch()
    app.exit()
  })
}

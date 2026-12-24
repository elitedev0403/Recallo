import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, globalShortcut, ipcMain } from 'electron'
import { bridgeMethods, channelFor } from '../bridge'
import { openCore, type Core } from '../core/core'
import { showMainWindow } from './main-window'
import { notify } from './notify'
import { saveSelectedText } from './save-text'
import { startedWithWindows, startWithWindows } from './startup'
import { showTray } from './tray'

function connectBridge(core: Core): void {
  for (const method of bridgeMethods) {
    const call = core[method] as (...args: unknown[]) => unknown
    ipcMain.handle(channelFor(method), (_event, ...args) => call(...args))
  }
}

function registerHotkeys(core: Core): void {
  if (!globalShortcut.register('Control+Alt+S', () => void saveSelectedText(core))) {
    notify('Ctrl+Alt+S is not available', 'Another program is using it, so it cannot save a Text.')
  }
}

function start(): void {
  let core: Core
  try {
    const dataFolder = app.getPath('userData')
    mkdirSync(dataFolder, { recursive: true })
    core = openCore({ databasePath: join(dataFolder, 'recallo.db'), clock: () => new Date() })
  } catch (error) {
    dialog.showErrorBox('Recallo could not open your saved data', String(error))
    app.exit(1)
    return
  }
  app.on('will-quit', () => core.close())
  connectBridge(core)
  showTray()
  registerHotkeys(core)
  startWithWindows()
  if (!startedWithWindows()) showMainWindow()
}

// Windows shows notifications only for an identity it knows: the installer's, or Electron's own.
app.setAppUserModelId(app.isPackaged ? 'io.github.elitedev0403.recallo' : process.execPath)

if (app.requestSingleInstanceLock()) {
  app.on('second-instance', showMainWindow)
  // Listening keeps Recallo in the tray when its window closes.
  app.on('window-all-closed', () => {})
  void app.whenReady().then(start)
} else {
  app.quit()
}

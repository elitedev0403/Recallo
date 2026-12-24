import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, globalShortcut, ipcMain } from 'electron'
import { bridgeMethods, channelFor, shellMethods, type Shell } from '../bridge'
import { openCore, type Core } from '../core/core'
import { announceChange, showMainWindow } from './main-window'
import { notify } from './notify'
import { closePopup, preparePopup, showPopup } from './popup'
import { saveSelectedText } from './save-text'
import { startedWithWindows, startWithWindows } from './startup'
import { showTray } from './tray'

function connectBridge(core: Core): void {
  for (const method of bridgeMethods) {
    const call = core[method] as (...args: unknown[]) => unknown
    ipcMain.handle(channelFor(method), (event, ...args) => {
      const result = call(...args)
      announceChange(event.sender)
      return result
    })
  }
  const shell: Shell = { closePopup }
  for (const method of shellMethods) {
    ipcMain.handle(channelFor(method), () => shell[method]())
  }
}

function registerHotkeys(core: Core): void {
  if (!globalShortcut.register('Control+Alt+S', () => void saveSelectedText(core))) {
    notify('Ctrl+Alt+S is not available', 'Another program is using it, so it cannot save a Text.')
  }
  if (!globalShortcut.register('Control+Alt+A', showPopup)) {
    notify('Ctrl+Alt+A is not available', 'Another program is using it, so it cannot add a Word.')
  }
}

function start(): void {
  let core: Core
  try {
    const dataFolder = app.getPath('userData')
    mkdirSync(dataFolder, { recursive: true })
    core = openCore({
      databasePath: join(dataFolder, 'recallo.db'),
      backupFolder: join(dataFolder, 'backups'),
      clock: () => new Date()
    })
  } catch (error) {
    dialog.showErrorBox('Recallo could not open your saved data', String(error))
    app.exit(1)
    return
  }
  app.on('will-quit', () => core.close())
  connectBridge(core)
  showTray()
  preparePopup()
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

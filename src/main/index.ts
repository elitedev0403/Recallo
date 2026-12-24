import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, dialog, ipcMain } from 'electron'
import { bridgeMethods, channelFor, shellMethods, type Shell } from '../bridge'
import { openCore, type Core } from '../core/core'
import { hotkeyLabel } from '../hotkey-label'
import { openBackupFolder, startBackups } from './backups'
import { fillDetailsWhileOpen } from './details'
import { startHotkeys } from './hotkeys'
import { announceChange, showMainWindow } from './main-window'
import { notify } from './notify'
import { ollama } from './ollama'
import { closePopup, preparePopup, showPopup } from './popup'
import { quitCleanly } from './quit'
import { saveSelectedText } from './save-text'
import { startedWithWindows, startWithWindows } from './startup'
import { showTray } from './tray'

function connectBridge(core: Core, shell: Shell): void {
  for (const method of bridgeMethods) {
    const call = core[method] as (...args: unknown[]) => unknown
    ipcMain.handle(channelFor(method), (event, ...args) => {
      const result = call(...args)
      announceChange(event.sender)
      return result
    })
  }
  for (const method of shellMethods) {
    const call = shell[method] as (...args: unknown[]) => unknown
    ipcMain.handle(channelFor(method), (_event, ...args) => call(...args))
  }
}

function start(): void {
  const dataFolder = app.getPath('userData')
  const backupFolder = join(dataFolder, 'backups')
  let core: Core
  try {
    mkdirSync(dataFolder, { recursive: true })
    core = openCore({
      databasePath: join(dataFolder, 'recallo.db'),
      backupFolder,
      clock: () => new Date(),
      generator: ollama,
      onDetailsChanged: () => announceChange()
    })
  } catch (error) {
    dialog.showErrorBox('Recallo could not open your saved data', String(error))
    app.exit(1)
    return
  }
  fillDetailsWhileOpen(core)
  quitCleanly(core)

  const hotkeys = startHotkeys(core, {
    saveText: () => void saveSelectedText(core),
    addWord: showPopup
  })
  connectBridge(core, {
    closePopup,
    getHotkeyState: hotkeys.getState,
    changeHotkey: hotkeys.change,
    resetHotkeys: hotkeys.reset,
    pauseHotkeys: hotkeys.pause,
    resumeHotkeys: hotkeys.resume,
    openBackupFolder: () => openBackupFolder(backupFolder)
  })
  showTray()
  preparePopup()
  const { hotkeys: wanted, unavailable } = hotkeys.getState()
  for (const action of unavailable) {
    notify(
      `${hotkeyLabel(wanted[action])} is not available`,
      'Another program is using it. You can choose another hotkey in Settings.',
      showMainWindow
    )
  }
  startBackups(core)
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

import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { bridgeMethods, channelFor } from '../bridge'
import { openCore, type Core } from '../core/core'

function connectBridge(core: Core): void {
  for (const method of bridgeMethods) {
    const call = core[method] as (...args: unknown[]) => unknown
    ipcMain.handle(channelFor(method), (_event, ...args) => call(...args))
  }
}

function openMainWindow(): void {
  const window = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: 640,
    minHeight: 420,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (event) => event.preventDefault())

  const devServer = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServer) void window.loadURL(devServer)
  else void window.loadFile(join(__dirname, '../renderer/index.html'))
}

void app.whenReady().then(() => {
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
  openMainWindow()
})

app.on('window-all-closed', () => app.quit())

import { join } from 'node:path'
import { app, BrowserWindow } from 'electron'
import { changedChannel } from '../bridge'

export const iconPath = join(__dirname, '../../resources/icon.png')

/** What every Recallo window shares: a page with no access to Node, unable to go elsewhere. */
export function createWindow(
  page: string,
  options: Electron.BrowserWindowConstructorOptions
): BrowserWindow {
  const window = new BrowserWindow({
    icon: iconPath,
    ...options,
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
  if (!app.isPackaged && devServer) void window.loadURL(`${devServer}/${page}`)
  else void window.loadFile(join(__dirname, '../renderer', page))
  return window
}

let mainWindow: BrowserWindow | null = null
let keepClosed = false
let follower = { opened: () => {}, closed: () => {} }

/** Calls back each time the main window opens and closes from now on, in place of any earlier callbacks. */
export function followMainWindow(callbacks: typeof follower): void {
  follower = callbacks
}

/** For when Recallo is quitting. */
export function keepMainWindowClosed(): void {
  keepClosed = true
}

/** Closing the window discards it, so that nothing but the hotkeys runs in the tray. */
export function showMainWindow(): void {
  if (keepClosed) return
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
    return
  }
  mainWindow = createWindow('index.html', {
    width: 1100,
    height: 760,
    minWidth: 820,
    minHeight: 420,
    autoHideMenuBar: true
  })
  mainWindow.on('closed', () => {
    mainWindow = null
    follower.closed()
  })
  follower.opened()
}

/** Tells the main window, if it is open, that data was saved from elsewhere. */
export function announceChange(savedBy?: Electron.WebContents): void {
  if (mainWindow && mainWindow.webContents !== savedBy) mainWindow.webContents.send(changedChannel)
}

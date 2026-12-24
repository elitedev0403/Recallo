import { app, screen, type BrowserWindow } from 'electron'
import { createWindow } from './main-window'
import { activeWindow, activateWindow } from './win32'

const WIDTH = 400
const HEIGHT = 92

let popup: BrowserWindow | null = null
let previousWindow: unknown = null
let quitting = false

/** Makes the popup ahead of time, so that typing can start as soon as the hotkey is pressed. */
export function preparePopup(): void {
  popup = createWindow('popup.html', {
    width: WIDTH,
    height: HEIGHT,
    show: false,
    frame: false,
    resizable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    title: 'Add a Word to Recallo'
  })
  // Above borderless games too.
  popup.setAlwaysOnTop(true, 'screen-saver')
  app.on('before-quit', () => (quitting = true))
  popup.on('close', (event) => {
    if (quitting) return
    event.preventDefault()
    closePopup()
  })
}

/** Shows the popup on the screen being used. */
export function showPopup(): void {
  if (!popup) return
  if (!popup.isFocused()) previousWindow = activeWindow()
  if (!popup.isVisible()) {
    const { workArea } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
    popup.setBounds({
      x: Math.round(workArea.x + (workArea.width - WIDTH) / 2),
      y: Math.round(workArea.y + workArea.height / 4),
      width: WIDTH,
      height: HEIGHT
    })
  }
  popup.show()
  popup.focus()
}

/** Hides the popup and returns to the program that was active before it. */
export function closePopup(): void {
  if (!popup?.isVisible()) return
  // If the user has already moved on to another program, leave them there.
  if (popup.isFocused()) activateWindow(previousWindow)
  popup.hide()
}

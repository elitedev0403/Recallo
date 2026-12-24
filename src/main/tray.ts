import { app, Menu, nativeImage, Tray } from 'electron'
import { iconPath, showMainWindow } from './main-window'

// Kept here because a Tray that is garbage collected disappears.
let tray: Tray | null = null

export function showTray(): void {
  const icon = nativeImage.createFromPath(iconPath).resize({ width: 32, quality: 'best' })
  tray = new Tray(icon)
  tray.setToolTip('Recallo')
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Open Recallo', click: showMainWindow },
      { type: 'separator' },
      { label: 'Quit', click: () => app.quit() }
    ])
  )
  tray.on('click', showMainWindow)
}

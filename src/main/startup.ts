import { app } from 'electron'

const HIDDEN = '--hidden'

/** Whether Windows started Recallo, rather than the user. */
export const startedWithWindows = (): boolean => process.argv.includes(HIDDEN)

/** Registers the installed app once, so that turning it off in Windows settings is respected. */
export function startWithWindows(): void {
  if (!app.isPackaged) return
  const { launchItems } = app.getLoginItemSettings({ args: [HIDDEN] })
  if (launchItems.length > 0) return
  // The uninstaller removes this entry by its name: see build/installer.nsh.
  app.setLoginItemSettings({ name: 'Recallo', openAtLogin: true, args: [HIDDEN] })
}

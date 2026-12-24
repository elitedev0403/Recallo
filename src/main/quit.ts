import { app, globalShortcut } from 'electron'
import type { Core } from '../core/core'
import { keepMainWindowClosed } from './main-window'

/** Holds up quitting until the AI model is unloaded, then closes the Core. */
export function quitCleanly(core: Core): void {
  let unloaded = false
  app.on('will-quit', (event) => {
    if (unloaded) return core.close()
    event.preventDefault()
    // Nothing may start Recallo working again during the wait.
    keepMainWindowClosed()
    globalShortcut.unregisterAll()
    void core.stopFillingDetails().finally(() => {
      unloaded = true
      // Electron ignores a quit requested while it is still cancelling this one.
      setImmediate(() => app.quit())
    })
  })
}

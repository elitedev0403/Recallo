import { app, globalShortcut } from 'electron'
import type { HotkeyAction, HotkeyChange, HotkeyState } from '../bridge'
import { defaultHotkeys, type Core, type Hotkeys } from '../core/core'

const allActions: HotkeyAction[] = ['saveText', 'addWord']

export interface HotkeyControl {
  getState(): HotkeyState
  change(action: HotkeyAction, accelerator: string): HotkeyChange
  reset(): HotkeyChange
  /** Lets key presses through to the settings screen while the user chooses a combination. */
  pause(): void
  resume(): void
}

/** Registers both hotkeys with Windows and keeps them registered as they change. */
export function startHotkeys(core: Core, run: Record<HotkeyAction, () => void>): HotkeyControl {
  let unavailable: HotkeyAction[] = []
  let paused = false

  const register = (action: HotkeyAction, accelerator: string) => {
    try {
      return globalShortcut.register(accelerator, run[action])
    } catch {
      // Electron throws for keys that it cannot use.
      return false
    }
  }
  const registerAll = (hotkeys: Hotkeys) => {
    globalShortcut.unregisterAll()
    unavailable = allActions.filter((action) => !register(action, hotkeys[action]))
  }

  const change = (wanted: Hotkeys): HotkeyChange => {
    if (wanted.saveText === wanted.addWord) return { outcome: 'used-by-recallo' }
    const current = core.getHotkeys()
    registerAll(wanted)
    paused = false
    const refused = unavailable.find((action) => wanted[action] !== current[action])
    if (refused) {
      registerAll(current)
      return { outcome: 'taken', accelerator: wanted[refused] }
    }
    core.saveHotkeys(wanted)
    return { outcome: 'changed' }
  }

  const resume = () => {
    if (!paused) return
    paused = false
    registerAll(core.getHotkeys())
  }

  registerAll(core.getHotkeys())
  // Covers the window closing while a combination is being chosen.
  app.on('browser-window-blur', resume)

  return {
    getState: () => ({ hotkeys: core.getHotkeys(), unavailable }),
    change: (action, accelerator) => change({ ...core.getHotkeys(), [action]: accelerator }),
    reset: () => change(defaultHotkeys),
    pause() {
      paused = true
      globalShortcut.unregisterAll()
    },
    resume
  }
}

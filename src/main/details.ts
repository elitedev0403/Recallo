import type { Core } from '../core/core'
import { followMainWindow } from './main-window'

/** Fills in Details only while the main window is open. */
export function fillDetailsWhileOpen(core: Core): void {
  followMainWindow({
    opened: () => core.startFillingDetails(),
    closed: () => void core.stopFillingDetails()
  })
}

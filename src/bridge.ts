import type { Core, Hotkeys } from './core/core'

/** The Core commands and queries the interface may use. Nothing else crosses the bridge. */
export const bridgeMethods = [
  'addText',
  'listTexts',
  'getText',
  'renameText',
  'deleteText',
  'markWord',
  'listHighlights',
  'addStandaloneWord',
  'listWords',
  'pickReminder',
  'getWord',
  'openWord',
  'saveDetails',
  'retryDetails',
  'deleteWord',
  'getDetailsProblem',
  'tryFillingAgain',
  'getModel',
  'saveModel'
] as const

export type BridgeMethod = (typeof bridgeMethods)[number]

export type HotkeyAction = keyof Hotkeys

export interface HotkeyState {
  hotkeys: Hotkeys
  /** Hotkeys that another program has taken. */
  unavailable: HotkeyAction[]
}

/** Unless the outcome is "changed", the old hotkeys keep working. */
export type HotkeyChange =
  | { outcome: 'changed' }
  | { outcome: 'used-by-recallo' }
  | { outcome: 'taken'; accelerator: string }

/** What the interface may ask of the Shell. */
export interface Shell {
  closePopup(): void
  getHotkeyState(): HotkeyState
  changeHotkey(action: HotkeyAction, accelerator: string): HotkeyChange
  resetHotkeys(): HotkeyChange
  pauseHotkeys(): void
  resumeHotkeys(): void
  openBackupFolder(): Promise<void>
}

export const shellMethods = [
  'closePopup',
  'getHotkeyState',
  'changeHotkey',
  'resetHotkeys',
  'pauseHotkeys',
  'resumeHotkeys',
  'openBackupFolder'
] as const satisfies (keyof Shell)[]

export type Bridge = {
  [M in BridgeMethod]: (...args: Parameters<Core[M]>) => Promise<ReturnType<Core[M]>>
} & {
  [M in keyof Shell]: (...args: Parameters<Shell[M]>) => Promise<Awaited<ReturnType<Shell[M]>>>
} & {
  /** Calls back when data was saved from outside this window. Returns a way to stop. */
  onChanged(callback: () => void): () => void
}

export const changedChannel = 'changed'

export const channelFor = (method: BridgeMethod | keyof Shell): string => `recallo:${method}`

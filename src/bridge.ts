import type { Core } from './core/core'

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
  'deleteWord'
] as const

export type BridgeMethod = (typeof bridgeMethods)[number]

/** What the interface may ask of the Shell. */
export interface Shell {
  closePopup(): void
}

export const shellMethods = ['closePopup'] as const satisfies (keyof Shell)[]

export type Bridge = {
  [M in BridgeMethod]: (...args: Parameters<Core[M]>) => Promise<ReturnType<Core[M]>>
} & {
  [M in keyof Shell]: (...args: Parameters<Shell[M]>) => Promise<ReturnType<Shell[M]>>
} & {
  /** Calls back when data was saved from outside this window. Returns a way to stop. */
  onChanged(callback: () => void): () => void
}

export const changedChannel = 'changed'

export const channelFor = (method: BridgeMethod | keyof Shell): string => `recallo:${method}`

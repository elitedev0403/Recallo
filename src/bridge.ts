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

export type Bridge = {
  [M in BridgeMethod]: (...args: Parameters<Core[M]>) => Promise<ReturnType<Core[M]>>
} & {
  /** Calls back when data was saved from outside this window. Returns a way to stop. */
  onChanged(callback: () => void): () => void
}

export const changedChannel = 'changed'

export const channelFor = (method: BridgeMethod): string => `core:${method}`

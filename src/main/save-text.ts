import type { Core } from '../core/core'
import { errorMessage } from '../error-message'
import { announceChange, showMainWindow } from './main-window'
import { notify } from './notify'
import { copySelectedText } from './selection'

let saving = false

/** Saves the writing selected in the active program as a Text. */
export async function saveSelectedText(core: Core): Promise<void> {
  if (saving) return
  saving = true
  try {
    const text = core.addText(await copySelectedText())
    if (text) {
      announceChange()
      notify('Text saved', text.title, showMainWindow)
    } else {
      notify('Nothing was saved', 'No selected text was found. Select some writing and try again.')
    }
  } catch (error) {
    notify('Nothing was saved', errorMessage(error))
  } finally {
    saving = false
  }
}

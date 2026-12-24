import {
  clipboardVersion,
  readClipboard,
  readClipboardText,
  sendCopy,
  waitForKeysReleased,
  writeClipboard
} from './win32'

const wait = (milliseconds: number) => new Promise((done) => setTimeout(done, milliseconds))

/** Waits for a copy to arrive and finish, or gives up. */
async function clipboardChanged(since: number): Promise<boolean> {
  for (let waited = 0; clipboardVersion() === since; waited += 15) {
    if (waited >= 1000) return false
    await wait(15)
  }
  // Programs often write several formats one after another.
  for (let version = -1; version !== clipboardVersion(); ) {
    version = clipboardVersion()
    await wait(60)
  }
  return true
}

/**
 * Copies the text selected in the active program, leaving the clipboard as it was.
 * Returns an empty string if no text was selected.
 */
export async function copySelectedText(): Promise<string> {
  await waitForKeysReleased()
  const previous = await readClipboard()
  const version = clipboardVersion()
  sendCopy()
  if (!(await clipboardChanged(version))) return ''
  try {
    return await readClipboardText()
  } finally {
    await writeClipboard(previous)
  }
}

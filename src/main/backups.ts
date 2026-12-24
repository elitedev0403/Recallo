import { mkdirSync } from 'node:fs'
import { powerMonitor, shell } from 'electron'
import type { Core } from '../core/core'
import { notify } from './notify'

const TEN_MINUTES = 10 * 60 * 1000

/** Backs up now, and soon after each new day begins while Recallo stays in the tray. */
export function startBackups(core: Core): void {
  let reportedOn = ''

  const backUp = () => {
    try {
      core.backUpIfDue()
    } catch (error) {
      // It is tried again every few minutes, but once a day is enough to be told.
      const today = new Date().toDateString()
      if (reportedOn === today) return
      reportedOn = today
      const reason = error instanceof Error ? error.message : String(error)
      notify('Recallo could not back up your data', `Your older backups are untouched. ${reason}`)
    }
  }

  backUp()
  setInterval(backUp, TEN_MINUTES)
  powerMonitor.on('resume', backUp)
}

export async function openBackupFolder(folder: string): Promise<void> {
  mkdirSync(folder, { recursive: true })
  const problem = await shell.openPath(folder)
  if (problem) throw new Error(problem)
}

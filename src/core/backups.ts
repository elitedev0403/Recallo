import { existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import type { DatabaseSync } from 'node:sqlite'

const KEPT = 14
const backupName = /^recallo-\d{4}-\d{2}-\d{2}\.db$/

const pathFor = (folder: string, day: string) => join(folder, `recallo-${day}.db`)

export const hasBackup = (folder: string, day: string): boolean => existsSync(pathFor(folder, day))

/** Writes a consistent copy of the database, then removes all but the latest backups. */
export function backUp(db: DatabaseSync, folder: string, day: string): void {
  mkdirSync(folder, { recursive: true })
  // Written under another name first, so that a half-written file never passes for a backup.
  const unfinished = `${pathFor(folder, day)}.unfinished`
  rmSync(unfinished, { force: true })
  db.prepare('VACUUM INTO ?').run(unfinished)
  renameSync(unfinished, pathFor(folder, day))

  removeOutdated(folder)
}

/** Today's backup is safe by now, so a file that can't be removed is left for the next time. */
function removeOutdated(folder: string): void {
  const outdated = readdirSync(folder).filter((name) => backupName.test(name)).sort().slice(0, -KEPT)
  for (const name of outdated) {
    try {
      rmSync(join(folder, name))
    } catch {
      continue
    }
  }
}

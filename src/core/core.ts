import { DatabaseSync } from 'node:sqlite'
import { localDay } from './local-day'
import { migrate } from './migrations'

export interface TextSummary {
  id: number
  title: string
  /** The local calendar day the Text was added, as YYYY-MM-DD. */
  addedOn: string
}

export interface Text extends TextSummary {
  body: string
}

export interface Core {
  /** Returns null, saving nothing, when there is no writing in the input. */
  addText(pasted: string): Text | null
  /** Newest first. */
  listTexts(): TextSummary[]
  getText(id: number): Text | null
  /** A blank title is ignored. Returns the Text as it now stands. */
  renameText(id: number, title: string): Text | null
  close(): void
}

export interface CoreOptions {
  databasePath: string
  clock: () => Date
}

export function openCore({ databasePath, clock }: CoreOptions): Core {
  const db = new DatabaseSync(databasePath)
  migrate(db)

  const insertText = db.prepare('INSERT INTO texts (title, body, added_on) VALUES (?, ?, ?)')
  const selectText = db.prepare(
    'SELECT id, title, added_on AS addedOn, body FROM texts WHERE id = ?'
  )
  const updateTitle = db.prepare('UPDATE texts SET title = ? WHERE id = ?')
  const selectSummaries = db.prepare(
    'SELECT id, title, added_on AS addedOn FROM texts ORDER BY id DESC'
  )

  const getText = (id: number): Text | null => {
    const row = selectText.get(id) as unknown as Text | undefined
    return row ? { ...row } : null
  }

  return {
    addText(pasted) {
      const body = pasted.replace(/\r\n?/g, '\n')
      const title = body.trim().split('\n')[0]!.trim()
      if (!title) return null
      const { lastInsertRowid } = insertText.run(title, body, localDay(clock()))
      return getText(Number(lastInsertRowid))
    },
    listTexts: () =>
      (selectSummaries.all() as unknown as TextSummary[]).map((row) => ({ ...row })),
    getText,
    renameText(id, title) {
      const trimmed = title.trim()
      if (trimmed) updateTitle.run(trimmed, id)
      return getText(id)
    },
    close: () => db.close()
  }
}

import { DatabaseSync } from 'node:sqlite'
import { localDay } from './local-day'
import { migrate } from './migrations'
import { onOneLine, sentenceAround, snapToWords, type Range } from './writing'

export interface TextSummary {
  id: number
  title: string
  /** The local calendar day the Text was added, as YYYY-MM-DD. */
  addedOn: string
}

export interface Text extends TextSummary {
  body: string
}

export interface Word {
  id: number
  written: string
  /** The local calendar day the Word was added, as YYYY-MM-DD. */
  addedOn: string
  /** The original sentence of a Text Word; null for a Standalone Word. */
  sentence: string | null
  /** The Text a Text Word was marked in; null once that Text is deleted. */
  text: { id: number; title: string } | null
}

/** The marked position of a Text Word in the body of its Text. */
export interface Highlight extends Range {
  wordId: number
}

export type MarkResult =
  | { outcome: 'marked'; word: Word }
  | { outcome: 'overlap' }
  | { outcome: 'no-word' }

export interface Core {
  /** Returns null, saving nothing, when there is no writing in the input. */
  addText(pasted: string): Text | null
  /** Newest first. */
  listTexts(): TextSummary[]
  getText(id: number): Text | null
  /** A blank title is ignored. Returns the Text as it now stands. */
  renameText(id: number, title: string): Text | null
  /** Marks the whole words touched by a range of the Text's body as one Text Word. */
  markWord(textId: number, start: number, end: number): MarkResult
  /** In reading order. */
  listHighlights(textId: number): Highlight[]
  getWord(id: number): Word | null
  /** Deleting a Text Word also removes its Highlight. */
  deleteWord(id: number): void
  close(): void
}

export interface CoreOptions {
  databasePath: string
  clock: () => Date
}

interface WordRow extends Omit<Word, 'text'> {
  textId: number | null
  title: string | null
}

const toWord = ({ textId, title, ...word }: WordRow): Word => ({
  ...word,
  text: textId === null ? null : { id: textId, title: title! }
})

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

  const insertTextWord = db.prepare(
    `INSERT INTO words (written, added_on, added_at, text_id, start_at, end_at, sentence)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
  const selectWord = db.prepare(
    `SELECT words.id, written, words.added_on AS addedOn, sentence, text_id AS textId, title
     FROM words LEFT JOIN texts ON texts.id = text_id WHERE words.id = ?`
  )
  const selectHighlights = db.prepare(
    `SELECT id AS wordId, start_at AS start, end_at AS end
     FROM words WHERE text_id = ? ORDER BY start_at`
  )
  const deleteWord = db.prepare('DELETE FROM words WHERE id = ?')

  const getWord = (id: number): Word | null => {
    const row = selectWord.get(id) as unknown as WordRow | undefined
    return row ? toWord(row) : null
  }

  const listHighlights = (textId: number) =>
    (selectHighlights.all(textId) as unknown as Highlight[]).map((row) => ({ ...row }))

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
    markWord(textId, start, end) {
      const text = getText(textId)
      const range = text && snapToWords(text.body, { start, end })
      if (!range) return { outcome: 'no-word' }
      const overlaps = listHighlights(textId).some(
        (other) => other.start < range.end && other.end > range.start
      )
      if (overlaps) return { outcome: 'overlap' }
      const now = clock()
      const { lastInsertRowid } = insertTextWord.run(
        onOneLine(text.body.slice(range.start, range.end)),
        localDay(now),
        now.getTime(),
        textId,
        range.start,
        range.end,
        sentenceAround(text.body, range)
      )
      return { outcome: 'marked', word: getWord(Number(lastInsertRowid))! }
    },
    listHighlights,
    getWord,
    deleteWord(id) {
      deleteWord.run(id)
    },
    close: () => db.close()
  }
}

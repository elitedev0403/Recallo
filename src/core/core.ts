import { DatabaseSync } from 'node:sqlite'
import { backUp, hasBackup } from './backups'
import type { DetailsGenerator } from './details-generator'
import { createDetailsQueue, type DetailsProblem, type WaitingWord } from './details-queue'
import { localDay, localWeek } from './local-day'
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

export interface Meaning {
  korean: string
  examples: string[]
}

export interface Details {
  meanings: Meaning[]
  chunks: string[]
}

export type DetailsStatus = 'waiting' | 'ready' | 'failed'

export interface Word {
  id: number
  written: string
  /** The local calendar day the Word was added, as YYYY-MM-DD. */
  addedOn: string
  /** The original sentence of a Text Word; null for a Standalone Word. */
  sentence: string | null
  /** The Text a Text Word was marked in; null once that Text is deleted. */
  text: { id: number; title: string } | null
  status: DetailsStatus
  /** Whether the user has edited the Details. */
  edited: boolean
  /** Milliseconds since 1970, or null if never Opened. */
  lastOpenedAt: number | null
}

export interface WordWithDetails extends Word {
  details: Details
}

/** The marked position of a Text Word in the body of its Text. */
export interface Highlight extends Range {
  wordId: number
}

export type MarkResult =
  | { outcome: 'marked'; word: Word }
  | { outcome: 'overlap' }
  | { outcome: 'no-word' }

export type AddWordResult =
  | { outcome: 'added'; word: Word }
  | { outcome: 'already-saved'; word: Word }

export type DateFilter =
  | { period: 'today' }
  /** Monday to Sunday. */
  | { period: 'week' }
  /** Local calendar days as YYYY-MM-DD, both included. */
  | { period: 'range'; from: string; to: string }

export interface WordFilter {
  dates?: DateFilter
  textId?: number
}

/** Key combinations in Electron's notation, such as "Control+Alt+S". */
export interface Hotkeys {
  saveText: string
  addWord: string
}

export const defaultHotkeys: Hotkeys = { saveText: 'Control+Alt+S', addWord: 'Control+Alt+A' }

/** The lightest model whose Korean Meanings were reliable; see issue #8 for the comparison. */
export const defaultModel = 'gemma4:e4b-it-qat'

export interface Core {
  /** Returns null, saving nothing, when there is no writing in the input. */
  addText(pasted: string): Text | null
  /** Newest first. */
  listTexts(): TextSummary[]
  getText(id: number): Text | null
  /** A blank title is ignored. Returns the Text as it now stands. */
  renameText(id: number, title: string): Text | null
  /** Its Words are kept, with their original sentences. */
  deleteText(id: number): void
  /** Marks the whole words touched by a range of the Text's body as one Text Word. */
  markWord(textId: number, start: number, end: number): MarkResult
  /** In reading order. */
  listHighlights(textId: number): Highlight[]
  /** Returns null, saving nothing, when the input is blank. */
  addStandaloneWord(typed: string): AddWordResult | null
  /** Newest first. */
  listWords(filter?: WordFilter): Word[]
  /** The 4 Words that have gone longest without being Opened, longest first. */
  pickReminder(): Word[]
  getWord(id: number): WordWithDetails | null
  /** Gets a Word because the user wants to see its Details, recording it as Opened. */
  openWord(id: number): WordWithDetails | null
  /** Replaces the Details with the user's version. Blank entries are left out. */
  saveDetails(id: number, details: Details): void
  /** Puts a failed Word back among those waiting for Details. */
  retryDetails(id: number): void
  /** Deleting a Text Word also removes its Highlight. */
  deleteWord(id: number): void
  /** Fills in waiting Words, one at a time, from now on. For when the main window opens. */
  startFillingDetails(): void
  /** Cancels any request, leaving its Word waiting. Resolves once the model is out of memory. */
  stopFillingDetails(): Promise<void>
  /** Why waiting Words aren't being filled in, or null if nothing is wrong. */
  getDetailsProblem(): DetailsProblem | null
  /** Carries on filling in Details after a problem, if the main window is open. */
  tryFillingAgain(): void
  /** The name of the AI model that fills in Details. */
  getModel(): string
  /** A blank name goes back to the default model. */
  saveModel(name: string): void
  getHotkeys(): Hotkeys
  saveHotkeys(hotkeys: Hotkeys): void
  /** Writes today's backup unless there is one. Returns whether it did; throws if it fails. */
  backUpIfDue(): boolean
  close(): void
}

export interface CoreOptions {
  databasePath: string
  backupFolder: string
  clock: () => Date
  generator: DetailsGenerator
  /** Called when Details, or whether they can be filled in, changed without a command. */
  onDetailsChanged: () => void
}

interface WordRow extends Omit<Word, 'text' | 'edited'> {
  edited: number
  textId: number | null
  title: string | null
}

const toWord = ({ textId, title, edited, ...word }: WordRow): Word => ({
  ...word,
  edited: edited === 1,
  text: textId === null ? null : { id: textId, title: title! }
})

const withoutBlanks = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean)

function tidyDetails({ meanings, chunks }: Details): Details {
  const tidied = meanings
    .map(({ korean, examples }) => ({ korean: korean.trim(), examples: withoutBlanks(examples) }))
    .filter(({ korean, examples }) => korean || examples.length)
  if (tidied.some(({ korean }) => !korean)) {
    throw new Error('An Example needs a Korean Meaning to belong to.')
  }
  return { meanings: tidied, chunks: withoutBlanks(chunks) }
}

export function openCore(options: CoreOptions): Core {
  const { databasePath, backupFolder, clock, generator, onDetailsChanged } = options
  const db = new DatabaseSync(databasePath)
  migrate(db)

  const insertText = db.prepare('INSERT INTO texts (title, body, added_on) VALUES (?, ?, ?)')
  const selectText = db.prepare(
    'SELECT id, title, added_on AS addedOn, body FROM texts WHERE id = ?'
  )
  const updateTitle = db.prepare('UPDATE texts SET title = ? WHERE id = ?')
  const deleteText = db.prepare('DELETE FROM texts WHERE id = ?')
  const selectSummaries = db.prepare(
    'SELECT id, title, added_on AS addedOn FROM texts ORDER BY id DESC'
  )

  const getText = (id: number): Text | null => {
    const row = selectText.get(id) as unknown as Text | undefined
    return row ? { ...row } : null
  }

  const insertStandaloneWord = db.prepare(
    'INSERT INTO words (written, added_on, added_at) VALUES (?, ?, ?)'
  )
  const insertTextWord = db.prepare(
    `INSERT INTO words (written, added_on, added_at, text_id, start_at, end_at, sentence)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
  const selectWords = `
    SELECT words.id, written, words.added_on AS addedOn, sentence, text_id AS textId, title,
      status, edited, last_opened_at AS lastOpenedAt
    FROM words LEFT JOIN texts ON texts.id = text_id`
  const selectWord = db.prepare(`${selectWords} WHERE words.id = ?`)
  const selectFilteredWords = db.prepare(
    `${selectWords}
     WHERE words.added_on BETWEEN ? AND ? AND text_id IS COALESCE(?, text_id)
     ORDER BY words.id DESC`
  )
  const selectReminder = db.prepare(
    `${selectWords} ORDER BY COALESCE(last_opened_at, added_at), words.id LIMIT 4`
  )
  const selectHighlights = db.prepare(
    `SELECT id AS wordId, start_at AS start, end_at AS end
     FROM words WHERE text_id = ? ORDER BY start_at`
  )
  const deleteWord = db.prepare('DELETE FROM words WHERE id = ?')

  const updateLastOpened = db.prepare('UPDATE words SET last_opened_at = ? WHERE id = ?')
  const updateEditedStatus = db.prepare('UPDATE words SET status = ?, edited = 1 WHERE id = ?')
  const selectNextWaiting = db.prepare(
    "SELECT id, written, sentence FROM words WHERE status = 'waiting' ORDER BY id LIMIT 1"
  )
  const updateFailedStatus = db.prepare("UPDATE words SET status = 'failed' WHERE id = ?")
  const updateRetriedStatus = db.prepare(
    "UPDATE words SET status = 'waiting' WHERE id = ? AND status = 'failed'"
  )
  const updateGeneratedStatus = db.prepare(
    "UPDATE words SET status = 'ready', edited = 0 WHERE id = ?"
  )
  const selectMeanings = db.prepare('SELECT id, korean FROM meanings WHERE word_id = ? ORDER BY id')
  const selectExamples = db.prepare('SELECT sentence FROM examples WHERE meaning_id = ? ORDER BY id')
  const selectChunks = db.prepare('SELECT chunk FROM chunks WHERE word_id = ? ORDER BY id')
  const insertMeaning = db.prepare('INSERT INTO meanings (word_id, korean) VALUES (?, ?)')
  const insertExample = db.prepare('INSERT INTO examples (meaning_id, sentence) VALUES (?, ?)')
  const insertChunk = db.prepare('INSERT INTO chunks (word_id, chunk) VALUES (?, ?)')
  const deleteMeanings = db.prepare('DELETE FROM meanings WHERE word_id = ?')
  const deleteChunks = db.prepare('DELETE FROM chunks WHERE word_id = ?')

  const selectSetting = db.prepare('SELECT value FROM settings WHERE name = ?')
  const upsertSetting = db.prepare(
    `INSERT INTO settings (name, value) VALUES (?, ?)
     ON CONFLICT (name) DO UPDATE SET value = excluded.value`
  )

  const inTransaction = (work: () => void) => {
    db.exec('BEGIN')
    try {
      work()
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  const getDetails = (wordId: number): Details => ({
    meanings: (selectMeanings.all(wordId) as { id: number; korean: string }[]).map(
      ({ id, korean }) => ({
        korean,
        examples: (selectExamples.all(id) as { sentence: string }[]).map((row) => row.sentence)
      })
    ),
    chunks: (selectChunks.all(wordId) as { chunk: string }[]).map((row) => row.chunk)
  })

  const replaceDetails = (wordId: number, { meanings, chunks }: Details) => {
    deleteMeanings.run(wordId)
    deleteChunks.run(wordId)
    for (const { korean, examples } of meanings) {
      const { lastInsertRowid } = insertMeaning.run(wordId, korean)
      for (const example of examples) insertExample.run(lastInsertRowid, example)
    }
    for (const chunk of chunks) insertChunk.run(wordId, chunk)
  }

  const getWord = (id: number): WordWithDetails | null => {
    const row = selectWord.get(id) as unknown as WordRow | undefined
    return row ? { ...toWord(row), details: getDetails(id) } : null
  }

  const daysIn = (dates?: DateFilter): { from: string; to: string } => {
    switch (dates?.period) {
      case 'today':
        return { from: localDay(clock()), to: localDay(clock()) }
      case 'week':
        return localWeek(clock())
      case 'range':
        return dates
      case undefined:
        return { from: '0000-01-01', to: '9999-12-31' }
    }
  }

  const listWords = ({ dates, textId }: WordFilter = {}) => {
    const { from, to } = daysIn(dates)
    const rows = selectFilteredWords.all(from, to, textId ?? null)
    return (rows as unknown as WordRow[]).map(toWord)
  }

  const listHighlights = (textId: number) =>
    (selectHighlights.all(textId) as unknown as Highlight[]).map((row) => ({ ...row }))

  const getSetting = (name: string) =>
    (selectSetting.get(name) as { value: string } | undefined)?.value

  const getModel = () => getSetting('model') || defaultModel

  const queue = createDetailsQueue({
    generator,
    model: getModel,
    nextWaiting: () => (selectNextWaiting.get() as unknown as WaitingWord | undefined) ?? null,
    saveGenerated: (id, details) =>
      inTransaction(() => {
        replaceDetails(id, details)
        updateGeneratedStatus.run(id)
      }),
    markFailed: (id) => updateFailedStatus.run(id),
    onChange: onDetailsChanged
  })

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
    deleteText(id) {
      deleteText.run(id)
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
      queue.wake()
      return { outcome: 'marked', word: getWord(Number(lastInsertRowid))! }
    },
    listHighlights,
    addStandaloneWord(typed) {
      const written = onOneLine(typed)
      if (!written) return null
      // SQLite ignores case only for unaccented letters, so compare here.
      const existing = listWords().find(
        (word) =>
          word.sentence === null && word.written.toLowerCase() === written.toLowerCase()
      )
      if (existing) return { outcome: 'already-saved', word: existing }
      const now = clock()
      const { lastInsertRowid } = insertStandaloneWord.run(written, localDay(now), now.getTime())
      queue.wake()
      return { outcome: 'added', word: getWord(Number(lastInsertRowid))! }
    },
    listWords,
    pickReminder: () => (selectReminder.all() as unknown as WordRow[]).map(toWord),
    getWord,
    openWord(id) {
      updateLastOpened.run(clock().getTime(), id)
      return getWord(id)
    },
    saveDetails(id, details) {
      const word = getWord(id)
      if (!word) return
      const tidied = tidyDetails(details)
      if (word.sentence !== null && tidied.meanings.length > 1) {
        throw new Error('A Text Word has only one Meaning, the one used in its Text.')
      }
      const hasDetails = tidied.meanings.length > 0 || tidied.chunks.length > 0
      inTransaction(() => {
        replaceDetails(id, tidied)
        updateEditedStatus.run(hasDetails ? 'ready' : 'waiting', id)
      })
      queue.discard(id)
      queue.wake()
    },
    retryDetails(id) {
      updateRetriedStatus.run(id)
      queue.wake()
    },
    deleteWord(id) {
      deleteWord.run(id)
      queue.discard(id)
    },
    startFillingDetails: queue.open,
    stopFillingDetails: queue.close,
    getDetailsProblem: queue.getProblem,
    tryFillingAgain: queue.restart,
    getModel,
    saveModel(name) {
      upsertSetting.run('model', name.trim())
      queue.restart()
    },
    getHotkeys() {
      const saved = getSetting('hotkeys')
      return saved ? (JSON.parse(saved) as Hotkeys) : defaultHotkeys
    },
    saveHotkeys(hotkeys) {
      upsertSetting.run('hotkeys', JSON.stringify(hotkeys))
    },
    backUpIfDue() {
      const today = localDay(clock())
      if (hasBackup(backupFolder, today)) return false
      backUp(db, backupFolder, today)
      return true
    },
    close() {
      void queue.close()
      db.close()
    }
  }
}

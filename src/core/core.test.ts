import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { openCore, type Core, type Details, type MarkResult, type Text, type Word } from './core'

let folder: string
let now: Date
let core: Core

const open = () => openCore({ databasePath: join(folder, 'recallo.db'), clock: () => now })

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'recallo-'))
  now = new Date(2026, 11, 24, 9, 0)
  core = open()
})

afterEach(() => {
  core.close()
  rmSync(folder, { recursive: true, force: true })
})

test('a pasted Text is titled with its first line and can be opened', () => {
  const added = core.addText('The Lost City\nNobody knew where it was.')

  expect(core.getText(added!.id)).toEqual({
    id: added!.id,
    title: 'The Lost City',
    addedOn: '2026-12-24',
    body: 'The Lost City\nNobody knew where it was.'
  })
})

test('the title skips blank lines and Windows line endings are normalised', () => {
  const added = core.addText('\r\n  \r\n  The Lost City  \r\nNobody knew.')

  expect(added).toMatchObject({
    title: 'The Lost City',
    body: '\n  \n  The Lost City  \nNobody knew.'
  })
})

test('blank input is not saved', () => {
  expect(core.addText('')).toBeNull()
  expect(core.addText(' \r\n\t\n ')).toBeNull()
})

test('Texts are listed newest first with title and date', () => {
  core.addText('First week')
  now = new Date(2026, 11, 31, 9, 0)
  core.addText('Second week\nMore writing.')

  expect(core.listTexts()).toEqual([
    { id: expect.any(Number), title: 'Second week', addedOn: '2026-12-31' },
    { id: expect.any(Number), title: 'First week', addedOn: '2026-12-24' }
  ])
})

test('a Text can be renamed without changing its body or date', () => {
  const { id } = core.addText('Untidy first line\nBody')!
  now = new Date(2026, 11, 31, 9, 0)

  core.renameText(id, '  Week 1  ')

  expect(core.getText(id)).toEqual({
    id,
    title: 'Week 1',
    addedOn: '2026-12-24',
    body: 'Untidy first line\nBody'
  })
})

test('renaming to a blank title keeps the old one', () => {
  const { id } = core.addText('Week 1')!

  expect(core.renameText(id, '   ')).toMatchObject({ title: 'Week 1' })
})

test('the date is the local calendar day on both sides of midnight', () => {
  now = new Date(2026, 11, 31, 23, 59)
  expect(core.addText('Late')).toMatchObject({ addedOn: '2026-12-31' })

  now = new Date(2027, 0, 1, 0, 1)
  expect(core.addText('Early')).toMatchObject({ addedOn: '2027-01-01' })
})

test('Texts are still there after a restart', () => {
  const { id } = core.addText('Week 1\nBody')!
  core.close()

  core = open()

  expect(core.getText(id)).toMatchObject({ title: 'Week 1', body: 'Week 1\nBody' })
})

/** Marks the first occurrence of `phrase`, or the first after `from`. */
const mark = (text: Text, phrase: string, from = 0) => {
  const start = text.body.indexOf(phrase, from)
  return core.markWord(text.id, start, start + phrase.length)
}

/** The writing under each Highlight of a Text. */
const highlighted = (text: Text) =>
  core.listHighlights(text.id).map(({ start, end }) => text.body.slice(start, end))

const markedWord = (result: MarkResult): Word => {
  if (result.outcome !== 'marked') throw new Error(`Not marked: ${result.outcome}`)
  return result.word
}

test('marking a word creates a Text Word with its original sentence', () => {
  const text = core.addText('Lost City\nNobody knew where it was. They gave up.')!

  const word = markedWord(mark(text, 'knew'))

  expect(core.getWord(word.id)).toMatchObject({
    written: 'knew',
    addedOn: '2026-12-24',
    sentence: 'Nobody knew where it was.',
    text: { id: text.id, title: 'Lost City' }
  })
})

test('only the marked position is highlighted when the word repeats', () => {
  const text = core.addText('The city was a city of gold.')!

  mark(text, 'city', 10)

  expect(core.listHighlights(text.id)).toEqual([
    { wordId: expect.any(Number), start: 15, end: 19 }
  ])
})

test('a phrase snaps to whole words, leaving out spaces and punctuation', () => {
  const text = core.addText("They didn't give up, well-known as they were.")!

  expect(markedWord(core.markWord(text.id, 14, 20)).written).toBe('give up')
  expect(markedWord(mark(text, 'dn')).written).toBe("didn't")
  expect(markedWord(mark(text, 'known')).written).toBe('well-known')
})

test('a phrase across a line break is written on one line', () => {
  const text = core.addText('They would never give\nup on the search.')!

  expect(markedWord(mark(text, 'give\nup'))).toMatchObject({
    written: 'give up',
    sentence: 'They would never give up on the search.'
  })
})

test('marking where there is no word saves nothing', () => {
  const text = core.addText('Wait ... what?')!

  expect(mark(text, ' ... ')).toEqual({ outcome: 'no-word' })
  expect(core.listHighlights(text.id)).toEqual([])
})

test('marks in one Text cannot overlap, but may touch', () => {
  const text = core.addText('They give up today.')!
  mark(text, 'give up')

  expect(mark(text, 'up today')).toEqual({ outcome: 'overlap' })
  expect(mark(text, 'give')).toEqual({ outcome: 'overlap' })
  expect(mark(text, 'today').outcome).toBe('marked')
  expect(highlighted(text)).toEqual(['give up', 'today'])
})

test('titles and initials do not cut the original sentence short', () => {
  const text = core.addText('It rained. Mr. Smith met Dr. Lee in the lobby. They left.')!

  expect(markedWord(mark(text, 'lobby')).sentence).toBe('Mr. Smith met Dr. Lee in the lobby.')
})

test('the same word marked in two Texts is two Words', () => {
  const first = core.addText('A bank of the river.')!
  const second = core.addText('The bank was closed.')!

  const inFirst = markedWord(mark(first, 'bank'))
  const inSecond = markedWord(mark(second, 'bank'))

  expect(inFirst.id).not.toBe(inSecond.id)
  expect(inFirst.sentence).toBe('A bank of the river.')
  expect(inSecond.sentence).toBe('The bank was closed.')
  expect(highlighted(first)).toEqual(['bank'])
})

test('deleting a Text Word removes its Highlight and it can be marked again', () => {
  const text = core.addText('They give up today.')!
  const { id } = markedWord(mark(text, 'give up'))

  core.deleteWord(id)

  expect(core.getWord(id)).toBeNull()
  expect(core.listHighlights(text.id)).toEqual([])
  expect(mark(text, 'give').outcome).toBe('marked')
})

test('Highlights are still there after a restart', () => {
  const text = core.addText('They give up today.')!
  mark(text, 'give up')
  core.close()

  core = open()

  expect(highlighted(text)).toEqual(['give up'])
})

const addWord = (written: string): Word => {
  const result = core.addStandaloneWord(written)
  if (result?.outcome !== 'added') throw new Error(`Not added: ${written}`)
  return result.word
}

const listed = () => core.listWords().map(({ written }) => written)

test('a typed-in Word is saved trimmed, dated today and without a Text', () => {
  const word = addWord('  give \t up ')

  expect(core.getWord(word.id)).toMatchObject({
    written: 'give up',
    addedOn: '2026-12-24',
    sentence: null,
    text: null
  })
})

test('a blank Word is not saved', () => {
  expect(core.addStandaloneWord(' \t ')).toBeNull()
  expect(core.listWords()).toEqual([])
})

test('a Standalone Word that already exists, ignoring case, is not saved again', () => {
  const first = addWord('Café')

  expect(core.addStandaloneWord(' CAFÉ ')).toMatchObject({
    outcome: 'already-saved',
    word: { id: first.id, written: 'Café' }
  })
  expect(listed()).toEqual(['Café'])
})

test('a Text Word is not a duplicate of a Standalone Word', () => {
  const text = core.addText('The bank was closed.')!
  mark(text, 'bank')

  addWord('bank')

  expect(listed()).toEqual(['bank', 'bank'])
})

test('every Word is listed newest first with its date', () => {
  const text = core.addText('The bank was closed.')!
  addWord('meadow')
  now = new Date(2026, 11, 25, 9, 0)
  mark(text, 'closed')
  addWord('give up')

  expect(core.listWords()).toMatchObject([
    { written: 'give up', addedOn: '2026-12-25' },
    { written: 'closed', addedOn: '2026-12-25' },
    { written: 'meadow', addedOn: '2026-12-24' }
  ])
})

test('a deleted Standalone Word leaves the list and can be added again', () => {
  core.deleteWord(addWord('meadow').id)

  expect(listed()).toEqual([])
  addWord('meadow')
})

test('Words are still there after a restart', () => {
  addWord('meadow')
  core.close()

  core = open()

  expect(listed()).toEqual(['meadow'])
})

const meadowDetails: Details = {
  meanings: [{ korean: '초원', examples: ['Cows grazed in the meadow.', 'A meadow of flowers.'] }],
  chunks: ['a green meadow', 'meadow grass']
}

test('a new Word has no Details and is waiting for them', () => {
  const { id } = addWord('meadow')

  expect(core.getWord(id)).toMatchObject({
    status: 'waiting',
    edited: false,
    details: { meanings: [], chunks: [] }
  })
  expect(core.listWords()).toMatchObject([{ status: 'waiting' }])
})

test('saved Details are kept in order, make the Word ready and record the edit', () => {
  const { id } = addWord('meadow')

  core.saveDetails(id, meadowDetails)

  expect(core.getWord(id)).toMatchObject({
    status: 'ready',
    edited: true,
    details: meadowDetails
  })
})

test('Details can be changed and removed', () => {
  const { id } = addWord('meadow')
  core.saveDetails(id, meadowDetails)

  const changed = { meanings: [{ korean: '목초지', examples: [] }], chunks: ['a green meadow'] }
  core.saveDetails(id, changed)
  expect(core.getWord(id)).toMatchObject({ details: changed })

  core.saveDetails(id, { meanings: [], chunks: [] })
  expect(core.getWord(id)).toMatchObject({
    status: 'waiting',
    edited: true,
    details: { meanings: [], chunks: [] }
  })
})

test('blank lines in Details are left out and spaces are trimmed', () => {
  const { id } = addWord('meadow')

  core.saveDetails(id, {
    meanings: [
      { korean: ' 초원 ', examples: [' A meadow. ', '  '] },
      { korean: '', examples: [' '] }
    ],
    chunks: ['', ' meadow grass ']
  })

  expect(core.getWord(id)!.details).toEqual({
    meanings: [{ korean: '초원', examples: ['A meadow.'] }],
    chunks: ['meadow grass']
  })
})

test('an Example without a Meaning is refused, leaving the Details as they were', () => {
  const { id } = addWord('meadow')
  core.saveDetails(id, meadowDetails)

  expect(() =>
    core.saveDetails(id, { meanings: [{ korean: ' ', examples: ['A meadow.'] }], chunks: [] })
  ).toThrow('Meaning')
  expect(core.getWord(id)!.details).toEqual(meadowDetails)
})

test('a Standalone Word can have several Meanings, a Text Word only one', () => {
  const twoMeanings = {
    meanings: [
      { korean: '은행', examples: ['I went to the bank.'] },
      { korean: '강둑', examples: ['The bank of the river.'] }
    ],
    chunks: []
  }
  const standalone = addWord('bank')
  const textWord = markedWord(mark(core.addText('The bank was closed.')!, 'bank'))

  core.saveDetails(standalone.id, twoMeanings)

  expect(core.getWord(standalone.id)!.details).toEqual(twoMeanings)
  expect(() => core.saveDetails(textWord.id, twoMeanings)).toThrow('one Meaning')
})

test('opening a Word gives its Details and records when it was Opened', () => {
  const { id } = addWord('meadow')
  core.saveDetails(id, meadowDetails)
  expect(core.getWord(id)!.lastOpenedAt).toBeNull()

  now = new Date(2026, 11, 26, 20, 30)

  expect(core.openWord(id)).toMatchObject({ details: meadowDetails, lastOpenedAt: now.getTime() })
  expect(core.getWord(id)).toMatchObject({ lastOpenedAt: now.getTime() })
})

test('Details are still there after a restart, and go when their Word is deleted', () => {
  const { id } = addWord('meadow')
  core.saveDetails(id, meadowDetails)
  core.close()

  core = open()

  expect(core.getWord(id)!.details).toEqual(meadowDetails)
  core.deleteWord(id)
  expect(core.openWord(id)).toBeNull()
})

import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { openCore, type Core } from './core'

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

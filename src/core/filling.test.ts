import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, test } from 'vitest'
import { openCore, type Core } from './core'
import type { DetailsGenerator, DetailsRequest, DetailsResponse } from './details-generator'

interface PendingRequest extends DetailsRequest {
  respond(response: DetailsResponse): Promise<void>
  answer(answer: unknown): Promise<void>
}

let folder: string
let core: Core
let requests: PendingRequest[]
let released: string[]
let finishRelease: Promise<void>
let changes: number

/** Lets the queue take every step it can without another answer. */
const settle = () => new Promise<void>((resolve) => setImmediate(resolve))

const open = (replaced: Partial<DetailsGenerator> = {}) =>
  openCore({
    databasePath: join(folder, 'recallo.db'),
    backupFolder: join(folder, 'backups'),
    clock: () => new Date(2026, 11, 24, 9, 0),
    generator: {
      generate: (request) =>
        new Promise((resolve, reject) => {
          request.signal.addEventListener('abort', () => reject(new Error('Aborted')))
          const respond = (response: DetailsResponse) => {
            resolve(response)
            return settle()
          }
          requests.push({
            ...request,
            respond,
            answer: (answer) => respond({ outcome: 'answered', answer: JSON.stringify(answer) })
          })
        }),
      release: (model) => {
        released.push(model)
        return finishRelease
      },
      ...replaced
    },
    onDetailsChanged: () => changes++
  })

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'recallo-'))
  requests = []
  released = []
  finishRelease = Promise.resolve()
  changes = 0
  core = open()
})

afterEach(() => {
  core.close()
  rmSync(folder, { recursive: true, force: true })
})

const addWord = (written: string) => core.addStandaloneWord(written)!.word.id

const addTextWord = (body: string, written: string) => {
  const start = body.indexOf(written)
  const result = core.markWord(core.addText(body)!.id, start, start + written.length)
  if (result.outcome !== 'marked') throw new Error(result.outcome)
  return result.word.id
}

const meadow = {
  meanings: [{ sense: 'grassy field', korean: '초원', examples: ['Cows grazed in the meadow.'] }],
  chunks: ['a green meadow', 'meadow grass']
}
const meadowDetails = {
  meanings: [{ korean: '초원', examples: ['Cows grazed in the meadow.'] }],
  chunks: ['a green meadow', 'meadow grass']
}

test('waiting Words are filled in one at a time, oldest first, while the window is open', async () => {
  const first = addWord('meadow')
  const second = addWord('field')
  await settle()
  expect(requests).toHaveLength(0)

  core.startFillingDetails()
  await settle()
  expect(requests).toMatchObject([{ written: 'meadow', sentence: null }])

  await requests[0]!.answer(meadow)
  expect(core.getWord(first)).toMatchObject({
    status: 'ready',
    edited: false,
    details: meadowDetails
  })
  expect(changes).toBe(1)
  expect(core.getWord(second)).toMatchObject({ status: 'waiting' })
  expect(requests.map(({ written }) => written)).toEqual(['meadow', 'field'])
})

test('a Text Word is filled in from its original sentence', async () => {
  addTextWord('It rained. We sat on the bank of the river.', 'bank')

  core.startFillingDetails()
  await settle()

  expect(requests).toMatchObject([
    { written: 'bank', sentence: 'We sat on the bank of the river.' }
  ])
})

test('a Word added while the window is open is filled in', async () => {
  core.startFillingDetails()
  await settle()

  addWord('meadow')
  await settle()
  await requests[0]!.answer(meadow)
  addTextWord('We sat on the bank.', 'bank')
  await settle()

  expect(requests.map(({ written }) => written)).toEqual(['meadow', 'bank'])
})

const model = 'gemma4:e4b-it-qat'

test('closing the window cancels the request, leaves the Word waiting and unloads the model', async () => {
  const id = addWord('meadow')
  addWord('field')
  core.startFillingDetails()
  await settle()

  await core.stopFillingDetails()

  expect(requests).toHaveLength(1)
  expect(requests[0]!.signal.aborted).toBe(true)
  expect(core.getWord(id)).toMatchObject({ status: 'waiting' })
  expect(released).toEqual([model])

  addWord('hill')
  await settle()
  expect(requests).toHaveLength(1)
})

test('reopening the window carries on once the model has finished unloading', async () => {
  let unloaded = () => {}
  finishRelease = new Promise((resolve) => (unloaded = resolve))
  addWord('meadow')
  core.startFillingDetails()
  await settle()

  void core.stopFillingDetails()
  await settle()
  core.startFillingDetails()
  await settle()
  expect(requests).toHaveLength(1)

  unloaded()
  await settle()
  expect(requests.map(({ written }) => written)).toEqual(['meadow', 'meadow'])
})

test('the model is unloaded once, when no Words are left waiting', async () => {
  addWord('meadow')
  addWord('field')
  core.startFillingDetails()
  await settle()

  await requests[0]!.answer(meadow)
  expect(released).toEqual([])
  await requests[1]!.answer(meadow)
  expect(released).toEqual([model])

  await core.stopFillingDetails()
  expect(released).toEqual([model])
})

test('nothing is unloaded when no Word needed the model', async () => {
  core.startFillingDetails()
  await core.stopFillingDetails()

  expect(released).toEqual([])
})

const userDetails = { meanings: [{ korean: '목초지', examples: [] }], chunks: [] }

test('Details the user writes while the model is answering are kept', async () => {
  const id = addWord('meadow')
  core.startFillingDetails()
  await settle()

  core.saveDetails(id, userDetails)
  await requests[0]!.answer(meadow)

  expect(core.getWord(id)).toMatchObject({ status: 'ready', edited: true, details: userDetails })
  expect(requests).toHaveLength(1)
})

test('Details the user has written are never sent to be filled in', async () => {
  core.saveDetails(addWord('meadow'), userDetails)

  core.startFillingDetails()
  await settle()

  expect(requests).toEqual([])
})

test('a Word whose Details the user cleared is filled in again', async () => {
  const id = addWord('meadow')
  core.saveDetails(id, userDetails)
  core.startFillingDetails()
  await settle()

  core.saveDetails(id, { meanings: [], chunks: [] })
  await settle()
  await requests[0]!.answer(meadow)

  expect(core.getWord(id)).toMatchObject({
    status: 'ready',
    edited: false,
    details: meadowDetails
  })
})

test('the answer for a Word deleted in the meantime is discarded, and the next Word follows', async () => {
  const id = addWord('meadow')
  addWord('field')
  core.startFillingDetails()
  await settle()

  core.deleteWord(id)
  await settle()

  expect(requests[0]!.signal.aborted).toBe(true)
  expect(core.getWord(id)).toBeNull()
  expect(requests.map(({ written }) => written)).toEqual(['meadow', 'field'])
})

test('an invalid answer is retried once, then the Word is marked failed and the next one follows', async () => {
  const id = addWord('meadow')
  addWord('field')
  core.startFillingDetails()
  await settle()

  await requests[0]!.respond({ outcome: 'answered', answer: '{"meanings": [' })
  expect(core.getWord(id)).toMatchObject({ status: 'waiting' })
  expect(requests).toMatchObject([
    { written: 'meadow' },
    { written: 'meadow' }
  ])

  await requests[1]!.answer({ meanings: [], chunks: [] })
  expect(core.getWord(id)).toMatchObject({
    status: 'failed',
    details: { meanings: [], chunks: [] }
  })
  expect(changes).toBe(1)
  expect(requests[2]).toMatchObject({ written: 'field' })
})

test('a valid second answer fills in the Word', async () => {
  const id = addWord('meadow')
  core.startFillingDetails()
  await settle()

  await requests[0]!.answer({})
  await requests[1]!.answer(meadow)

  expect(core.getWord(id)).toMatchObject({ status: 'ready', details: meadowDetails })
})

test('a failed Word can be retried', async () => {
  const id = addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.answer({})
  await requests[1]!.answer({})
  expect(core.getWord(id)).toMatchObject({ status: 'failed' })

  core.retryDetails(id)
  expect(core.getWord(id)).toMatchObject({ status: 'waiting' })
  await settle()
  await requests[2]!.answer(meadow)

  expect(core.getWord(id)).toMatchObject({ status: 'ready', details: meadowDetails })
})

test('retrying a Word that has not failed leaves it as it is', () => {
  const id = addWord('meadow')
  core.saveDetails(id, userDetails)

  core.retryDetails(id)

  expect(core.getWord(id)).toMatchObject({ status: 'ready', details: userDetails })
})

const meaning = (korean: string, ...examples: string[]) => ({ korean, examples })
const withExample = (example: string) => ({
  meanings: [meaning('문제', example)],
  chunks: ['the main issue']
})
const withKorean = (korean: string) => ({
  meanings: [meaning(korean, 'The main issue is the cost.')],
  chunks: ['the main issue']
})

const statusAfter = async (id: number, answer: unknown) => {
  core.startFillingDetails()
  await settle()
  await requests[0]!.answer(answer)
  return core.getWord(id)!.status
}

test.each([
  ['~할 여유가 있다'],
  ['벌을 면하다'],
  ['(값을) 내다, 치르다']
])('the Meaning %s is accepted', async (korean) => {
  expect(await statusAfter(addWord('issue'), withKorean(korean))).toBe('ready')
})

test.each([[''], ['problem'], ['문제 issue'], ['問題'], ['문제 問題'], ['もんだい 문제'], ['문제 проблема']])(
  'the Meaning "%s" is refused',
  async (korean) => {
    expect(await statusAfter(addWord('issue'), withKorean(korean))).toBe('waiting')
  }
)

test.each([
  ['The main issue is the cost.'],
  ['Is that an issue?'],
  ['She said, "That is not the issue."'],
  ['We met at 5 a.m. and left at 6 a.m. to avoid the issue.'],
  ['Mr. Kim raised the issue at the café.']
])('the Example %s is accepted', async (example) => {
  expect(await statusAfter(addWord('issue'), withExample(example))).toBe('ready')
})

test.each([
  ['The main issue is the cost.</th>], '],
  ['The main issue is the cost.</th>.'],
  ['The main issue is the cost'],
  ['The main issue is the cost. The main issue is the cost.'],
  ['The main issue is the cost.The main issue is the cost!'],
  ['The main issue is 비용.'],
  ['...'],
  ['']
])('the Example "%s" is refused', async (example) => {
  expect(await statusAfter(addWord('issue'), withExample(example))).toBe('waiting')
})

test('an Example that repeats the original sentence is refused', async () => {
  const id = addTextWord('The main issue is the cost.', 'issue')

  expect(await statusAfter(id, withExample('the main issue is the cost!'))).toBe('waiting')
})

test.each([
  ['no Example', { meanings: [meaning('문제')], chunks: ['the main issue'] }],
  ['no Chunks', { meanings: [meaning('문제', 'It is an issue.')], chunks: [] }],
  ['a blank Chunk', { meanings: [meaning('문제', 'It is an issue.')], chunks: [' '] }],
  ['Korean in a Chunk', { meanings: [meaning('문제', 'It is an issue.')], chunks: ['주요 issue'] }],
  ['the wrong structure', { meanings: '문제', chunks: 'issue' }],
  ['nothing', null]
])('an answer with %s is refused', async (_problem, answer) => {
  expect(await statusAfter(addWord('issue'), answer)).toBe('waiting')
})

const bank = {
  meanings: [
    meaning('은행', 'I went to the bank.'),
    meaning('강둑', 'Two boys were fishing from the bank.')
  ],
  chunks: ['river bank']
}

test('a Standalone Word can be given several Meanings', async () => {
  const id = addWord('bank')

  expect(await statusAfter(id, bank)).toBe('ready')
  expect(core.getWord(id)!.details).toEqual(bank)
})

test('a Text Word given several Meanings is refused', async () => {
  expect(await statusAfter(addTextWord('We sat on the bank.', 'bank'), bank)).toBe('waiting')
})

const notRunning: DetailsResponse = {
  outcome: 'unavailable',
  reason: 'not-running',
  message: 'Connection refused'
}

test('when the model is unavailable Words stay waiting and the problem is reported', async () => {
  const id = addWord('meadow')
  addWord('field')
  core.startFillingDetails()
  await settle()
  expect(core.getDetailsProblem()).toBeNull()

  await requests[0]!.respond(notRunning)

  expect(requests).toHaveLength(1)
  expect(core.getWord(id)).toMatchObject({ status: 'waiting' })
  expect(core.getDetailsProblem()).toEqual({
    reason: 'not-running',
    message: 'Connection refused',
    model
  })
  expect(changes).toBe(1)
})

test('trying again clears the problem and carries on', async () => {
  const id = addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.respond(notRunning)

  core.tryFillingAgain()
  expect(core.getDetailsProblem()).toBeNull()
  await settle()
  await requests[1]!.answer(meadow)

  expect(core.getWord(id)).toMatchObject({ status: 'ready' })
})

test('adding a Word tries again, reporting the problem until the model answers', async () => {
  addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.respond(notRunning)

  addWord('field')
  await settle()
  expect(requests).toHaveLength(2)
  expect(core.getDetailsProblem()).toMatchObject({ reason: 'not-running' })

  await requests[1]!.answer(meadow)
  expect(core.getDetailsProblem()).toBeNull()
})

test('reopening the window tries again', async () => {
  addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.respond(notRunning)
  await core.stopFillingDetails()

  core.startFillingDetails()
  await settle()

  expect(core.getDetailsProblem()).toBeNull()
  expect(requests).toHaveLength(2)
})

test('no problem is reported when no Words are waiting', async () => {
  const id = addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.respond(notRunning)

  core.deleteWord(id)

  expect(core.getDetailsProblem()).toBeNull()
})

test('trying again while the window is closed does nothing', async () => {
  addWord('meadow')

  core.tryFillingAgain()
  await settle()

  expect(requests).toEqual([])
})

test('a generator that breaks is reported as a problem', async () => {
  core.close()
  core = open({ generate: () => Promise.reject(new Error('Out of memory')) })
  const id = addWord('meadow')

  core.startFillingDetails()
  await settle()

  expect(core.getDetailsProblem()).toMatchObject({ reason: 'other', message: 'Out of memory' })
  expect(core.getWord(id)).toMatchObject({ status: 'waiting' })
})

test('a model that cannot be unloaded does not stop later Words', async () => {
  core.close()
  core = open({ release: () => Promise.reject(new Error('Connection refused')) })
  addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.answer(meadow)

  addWord('field')
  await settle()

  expect(requests).toHaveLength(2)
})

test('the model name can be changed, survives a restart and goes back to the default when blank', () => {
  expect(core.getModel()).toBe(model)

  core.saveModel(' gemma4:e2b-it-qat ')
  core.close()
  core = open()
  expect(core.getModel()).toBe('gemma4:e2b-it-qat')

  core.saveModel('  ')
  expect(core.getModel()).toBe(model)
})

test('changing the model unloads the old one and asks the new one about the same Word', async () => {
  addWord('meadow')
  core.startFillingDetails()
  await settle()

  core.saveModel('other-model')
  await settle()

  expect(requests[0]!.signal.aborted).toBe(true)
  expect(released).toEqual([model])
  expect(requests[1]).toMatchObject({ written: 'meadow', model: 'other-model' })
})

test('changing the model after a problem tries again', async () => {
  addWord('meadow')
  core.startFillingDetails()
  await settle()
  await requests[0]!.respond({ outcome: 'unavailable', reason: 'model-missing', message: '' })

  core.saveModel('other-model')
  await settle()

  expect(core.getDetailsProblem()).toBeNull()
  expect(requests[1]).toMatchObject({ model: 'other-model' })
})

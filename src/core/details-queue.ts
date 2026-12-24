import { errorMessage } from '../error-message'
import type { Details } from './core'
import type { DetailsGenerator, DetailsProblemReason } from './details-generator'
import { parseAnswer } from './generated-details'

const MAX_ATTEMPTS = 2

export interface WaitingWord {
  id: number
  written: string
  sentence: string | null
}

/** Why waiting Words can't be filled in at the moment. */
export interface DetailsProblem {
  reason: DetailsProblemReason
  message: string
  model: string
}

interface QueueOptions {
  generator: DetailsGenerator
  model: () => string
  nextWaiting: () => WaitingWord | null
  saveGenerated: (wordId: number, details: Details) => void
  markFailed: (wordId: number) => void
  onChange: () => void
}

export interface DetailsQueue {
  open(): void
  /** Resolves once the model is out of memory. */
  close(): Promise<void>
  /** Looks for waiting Words, even if the model was unavailable last time. */
  wake(): void
  /** Forgets any problem and starts afresh, with the model that is now chosen. */
  restart(): void
  /** Abandons the current request if it is for this Word. */
  discard(wordId: number): void
  getProblem(): DetailsProblem | null
}

/** Fills in waiting Words one at a time while it is open. */
export function createDetailsQueue(options: QueueOptions): DetailsQueue {
  const { generator, model, nextWaiting, saveGenerated, markFailed, onChange } = options
  let isOpen = false
  let running = false
  let finished = Promise.resolve()
  let current: { wordId: number; request: AbortController } | null = null
  let loadedModel: string | null = null
  /** Set when the model is unavailable, so that it isn't asked again and again. */
  let paused = false
  let problem: DetailsProblem | null = null

  const pause = (reason: DetailsProblemReason, message: string) => {
    paused = true
    problem = { reason, message, model: model() }
    onChange()
  }

  const fill = async (word: WaitingWord, chosenModel: string) => {
    const request = new AbortController()
    const { signal } = request
    current = { wordId: word.id, request }
    loadedModel = chosenModel
    try {
      for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        const response = await generator.generate({
          written: word.written,
          sentence: word.sentence,
          model: chosenModel,
          signal
        })
        if (signal.aborted) return
        if (response.outcome === 'unavailable') return pause(response.reason, response.message)
        problem = null
        const details = parseAnswer(response.answer, word.sentence)
        if (details) {
          saveGenerated(word.id, details)
          return onChange()
        }
      }
      markFailed(word.id)
      onChange()
    } catch (error) {
      if (!signal.aborted) pause('other', errorMessage(error))
    } finally {
      current = null
    }
  }

  const unload = async (unneeded: string) => {
    try {
      await generator.release(unneeded)
    } catch {
      // Nothing more can be done here; the model also unloads by itself when left unused.
    }
    loadedModel = null
  }

  const run = async () => {
    while (true) {
      const word = isOpen && !paused ? nextWaiting() : null
      const chosenModel = word && model()
      // Words may start waiting while a model unloads, so look again afterwards.
      if (loadedModel && loadedModel !== chosenModel) await unload(loadedModel)
      else if (word && chosenModel) await fill(word, chosenModel)
      else break
    }
    running = false
  }

  const wake = () => {
    paused = false
    if (running || !isOpen) return
    running = true
    finished = run()
  }

  const restart = () => {
    problem = null
    current?.request.abort()
    wake()
  }

  return {
    open() {
      isOpen = true
      restart()
    },
    close() {
      isOpen = false
      current?.request.abort()
      return finished
    },
    wake,
    restart,
    discard(wordId) {
      if (current?.wordId === wordId) current.request.abort()
    },
    getProblem: () => (problem && nextWaiting() ? problem : null)
  }
}

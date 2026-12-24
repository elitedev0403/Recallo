import type { Details, Meaning } from './core'

const hangul = /\p{Script=Hangul}/u
const letterNotHangul = /[^\P{L}\p{Script=Hangul}]/u
const letterNotLatin = /[^\P{L}\p{Script=Latin}]/u
const latin = /\p{Script=Latin}/u
/** Leftovers of code or markup, which small models sometimes add. */
const markup = /[<>{}[\]|\\]/
const endsLikeASentence = /[.!?]['"’”)]*$/

const isKorean = (text: string) =>
  hangul.test(text) && !letterNotHangul.test(text) && !markup.test(text)

const isEnglish = (text: string) =>
  latin.test(text) && !letterNotLatin.test(text) && !markup.test(text)

/** Only the words, so that case and punctuation make no difference. */
const wordsOf = (text: string) => (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ')

function repeatsItself(text: string): boolean {
  // Single words are left out because "a.m." and "Mr." also end in a dot.
  const sentences = text.split(/[.!?]+/).map(wordsOf).filter((words) => words.includes(' '))
  return new Set(sentences).size < sentences.length
}

const isExample = (text: string, original: string | null) =>
  isEnglish(text) &&
  endsLikeASentence.test(text) &&
  !repeatsItself(text) &&
  (original === null || wordsOf(text) !== wordsOf(original))

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

/** The entries without surrounding spaces, or null if this isn't a list of text. */
const textList = (value: unknown): string[] | null =>
  Array.isArray(value) && value.every((entry) => typeof entry === 'string')
    ? value.map((entry) => entry.trim())
    : null

function parseMeaning(value: unknown, original: string | null): Meaning | null {
  if (!isObject(value) || typeof value.korean !== 'string') return null
  const korean = value.korean.trim()
  const examples = textList(value.examples)
  if (!isKorean(korean) || !examples?.length) return null
  return examples.every((example) => isExample(example, original)) ? { korean, examples } : null
}

/** The Details in a model's answer, or null if any part of it can't be trusted. */
export function parseAnswer(answer: string, sentence: string | null): Details | null {
  const parsed = parseJson(answer)
  if (!isObject(parsed) || !Array.isArray(parsed.meanings)) return null

  const meanings = parsed.meanings.map((meaning) => parseMeaning(meaning, sentence))
  const chunks = textList(parsed.chunks)
  const isTextWord = sentence !== null
  if (meanings.length === 0 || (isTextWord && meanings.length > 1)) return null
  if (!meanings.every((meaning) => meaning !== null)) return null
  if (!chunks?.length || !chunks.every(isEnglish)) return null
  return { meanings, chunks }
}

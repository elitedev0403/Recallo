export interface Range {
  start: number
  /** Exclusive. */
  end: number
}

const word = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*/gu

/** Where the words are in some writing. "didn't" and "well-known" are one word each. */
export const findWords = (writing: string): Range[] =>
  Array.from(writing.matchAll(word), ({ 0: { length }, index }) => ({
    start: index,
    end: index + length
  }))

/** Widens or narrows a range to the whole words it touches, or null if it touches none. */
export function snapToWords(writing: string, { start, end }: Range): Range | null {
  const touched = findWords(writing).filter((found) => found.start < end && found.end > start)
  return touched.length ? { start: touched[0]!.start, end: touched.at(-1)!.end } : null
}

export const onOneLine = (writing: string): string => writing.trim().replace(/\s+/g, ' ')

const sentences = new Intl.Segmenter('en', { granularity: 'sentence' })
const endsWithTitleOrInitial = /(?:^|\s)(?:Mr|Mrs|Ms|Dr|Prof|St|vs|e\.g|i\.e|\p{Lu})\.\s*$/u

/** The sentence around a range, or all the sentences it spans. */
export function sentenceAround(writing: string, range: Range): string {
  const found: Range[] = []
  for (const { segment, index } of sentences.segment(writing)) {
    const previous = found.at(-1)
    // Writing copied from a PDF or email breaks its lines mid-sentence.
    const continues =
      previous &&
      (endsWithTitleOrInitial.test(writing.slice(previous.start, previous.end)) ||
        (/[^\n]\n$/.test(writing.slice(previous.start, previous.end)) && /^\p{Ll}/u.test(segment)))
    if (continues) previous.end = index + segment.length
    else found.push({ start: index, end: index + segment.length })
  }
  const spanned = found.filter(({ start, end }) => start < range.end && end > range.start)
  return onOneLine(writing.slice(spanned[0]!.start, spanned.at(-1)!.end))
}

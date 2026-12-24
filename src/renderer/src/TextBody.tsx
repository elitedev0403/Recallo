import { useMemo, useRef, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import type { Highlight } from '../../core/core'
import { findWords } from '../../core/writing'

interface Props {
  body: string
  highlights: Highlight[]
  openWordId: number | null
  onMark: (start: number, end: number) => void
  onOpenWord: (id: number) => void
}

/** The writing of a Text. Clicking a word or dragging across several marks them. */
export function TextBody({ body, highlights, openWordId, onMark, onOpenWord }: Props) {
  const container = useRef<HTMLDivElement>(null)
  const words = useMemo(() => findWords(body), [body])

  const pieces: ReactNode[] = []
  let position = 0
  const addPlain = (until: number) => {
    if (until > position) pieces.push(body.slice(position, until))
    position = until
  }
  const addWords = (until: number) => {
    for (const { start, end } of words) {
      if (start < position || end > until) continue
      addPlain(start)
      pieces.push(
        <span key={start} className="word" data-start={start} data-end={end}>
          {body.slice(start, end)}
        </span>
      )
      position = end
    }
    addPlain(until)
  }
  for (const { wordId, start, end } of highlights) {
    addWords(start)
    pieces.push(
      <mark
        key={start}
        role="button"
        tabIndex={0}
        aria-pressed={wordId === openWordId}
        data-word-id={wordId}
        onKeyDown={(event) => event.key === 'Enter' && onOpenWord(wordId)}
      >
        {body.slice(start, end)}
      </mark>
    )
    position = end
  }
  addWords(body.length)

  /** Where a place in the page falls in the body, which the page repeats exactly. */
  const offsetOf = (node: Node, offset: number) => {
    const before = document.createRange()
    before.selectNodeContents(container.current!)
    before.setEnd(node, offset)
    return before.toString().length
  }

  /** The place in the writing nearest to the pointer, even when it is outside the writing. */
  const placeAt = ({ clientX, clientY }: { clientX: number; clientY: number }) => {
    const { left, right, top, bottom } = container.current!.getBoundingClientRect()
    const place = document.caretPositionFromPoint(
      Math.min(Math.max(clientX, left + 1), right - 1),
      Math.min(Math.max(clientY, top + 1), bottom - 1)
    )
    return place && container.current!.contains(place.offsetNode) ? place : null
  }

  // The browser's own selection jumps to distant places when a drag leaves the writing.
  const startPointing = (event: ReactMouseEvent) => {
    if (event.button !== 0) return
    event.preventDefault()
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const selection = window.getSelection()!
    selection.removeAllRanges()
    const from = placeAt(event)

    const drag = (moved: MouseEvent) => {
      const to = placeAt(moved)
      if (from && to) {
        selection.setBaseAndExtent(from.offsetNode, from.offset, to.offsetNode, to.offset)
      }
    }
    const finish = (released: MouseEvent) => {
      window.removeEventListener('mousemove', drag)
      const range = selection.rangeCount ? selection.getRangeAt(0).cloneRange() : null
      selection.removeAllRanges()
      // The first click of a double click has already done the work.
      if (container.current && released.detail <= 1) finishPointing(released.target, range)
    }
    window.addEventListener('mousemove', drag)
    window.addEventListener('mouseup', finish, { once: true })
  }

  const finishPointing = (releasedOn: EventTarget | null, range: Range | null) => {
    const dragged = range !== null && range.toString().trim() !== ''
    const pointedAt = dragged ? range.commonAncestorContainer : releasedOn
    const target = pointedAt instanceof Element ? pointedAt : (pointedAt as Node | null)?.parentElement
    if (!container.current!.contains(target ?? null)) return

    const highlight = target?.closest<HTMLElement>('mark')
    if (highlight) return onOpenWord(Number(highlight.dataset['wordId']))
    if (dragged) {
      return onMark(
        offsetOf(range.startContainer, range.startOffset),
        offsetOf(range.endContainer, range.endOffset)
      )
    }
    const word = target?.closest<HTMLElement>('.word')
    if (word) onMark(Number(word.dataset['start']), Number(word.dataset['end']))
  }

  return (
    <div
      className="body"
      ref={container}
      onMouseDown={startPointing}
    >
      {pieces}
    </div>
  )
}

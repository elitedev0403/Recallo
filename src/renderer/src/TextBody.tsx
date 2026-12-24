import { useMemo, useRef, type ReactNode } from 'react'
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

  const finishPointing = (event: MouseEvent) => {
    const selection = window.getSelection()
    const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null
    selection?.removeAllRanges()
    // The first click of a double click has already done the work.
    if (event.detail > 1 || !container.current) return

    const inside = (node: Node) => container.current!.contains(node)
    const elementAt = (node: Node) => (node instanceof Element ? node : node.parentElement)
    const dragged = range && !range.collapsed && range.toString().trim() !== ''
    const target = dragged
      ? elementAt(range.commonAncestorContainer)
      : event.target instanceof Element && inside(event.target)
        ? event.target
        : null

    const highlight = target?.closest<HTMLElement>('mark')
    if (highlight) return onOpenWord(Number(highlight.dataset['wordId']))
    if (dragged) {
      return onMark(
        inside(range.startContainer) ? offsetOf(range.startContainer, range.startOffset) : 0,
        inside(range.endContainer) ? offsetOf(range.endContainer, range.endOffset) : body.length
      )
    }
    const word = target?.closest<HTMLElement>('.word')
    if (word) onMark(Number(word.dataset['start']), Number(word.dataset['end']))
  }

  return (
    <div
      className="body"
      ref={container}
      onMouseDown={(event) => {
        if (event.button !== 0) return
        window.getSelection()?.removeAllRanges()
        // A drag may end outside the writing.
        window.addEventListener('mouseup', finishPointing, { once: true })
      }}
    >
      {pieces}
    </div>
  )
}

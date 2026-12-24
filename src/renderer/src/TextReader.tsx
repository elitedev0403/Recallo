import { useState } from 'react'
import { useCoreAccess, useCoreQuery } from './core-access'
import { TextBody } from './TextBody'
import { TextTitle } from './TextTitle'
import { WordSidebar } from './WordSidebar'

export function TextReader({ id }: { id: number }) {
  const { attempt, notify } = useCoreAccess()
  const [openWordId, setOpenWordId] = useState<number | null>(null)
  const text = useCoreQuery(() => window.recallo.getText(id), [id])
  const highlights = useCoreQuery(() => window.recallo.listHighlights(id), [id])

  if (!text || !highlights) return null

  const rename = (title: string) =>
    attempt(async () => {
      await window.recallo.renameText(id, title)
    })

  const mark = (start: number, end: number) =>
    attempt(async () => {
      const { outcome } = await window.recallo.markWord(id, start, end)
      if (outcome === 'overlap') notify('Part of that is already marked.')
    })

  const openWord = (wordId: number) =>
    attempt(async () => {
      await window.recallo.openWord(wordId)
      setOpenWordId(wordId)
    })

  return (
    <div className="reader">
      <article>
        <TextTitle title={text.title} onRename={(title) => void rename(title)} />
        <time dateTime={text.addedOn}>{text.addedOn}</time>
        <TextBody
          body={text.body}
          highlights={highlights}
          openWordId={openWordId}
          onMark={(start, end) => void mark(start, end)}
          onOpenWord={(wordId) => void openWord(wordId)}
        />
      </article>
      {openWordId !== null && (
        <WordSidebar key={openWordId} id={openWordId} onClose={() => setOpenWordId(null)} />
      )}
    </div>
  )
}

import { useState } from 'react'
import { useCoreAccess, useCoreQuery } from './core-access'
import { ConfirmDialog } from './ConfirmDialog'
import { TextBody } from './TextBody'
import { TextTitle } from './TextTitle'
import { WordSidebar } from './WordSidebar'

interface Props {
  id: number
  onDeleted: () => void
}

export function TextReader({ id, onDeleted }: Props) {
  const { attempt, notify } = useCoreAccess()
  const [openWordId, setOpenWordId] = useState<number | null>(null)
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const text = useCoreQuery(() => window.recallo.getText(id), [id])
  const highlights = useCoreQuery(() => window.recallo.listHighlights(id), [id])

  if (!text || !highlights) return null

  const rename = (title: string) =>
    attempt(async () => {
      await window.recallo.renameText(id, title)
    })

  const remove = () =>
    attempt(async () => {
      await window.recallo.deleteText(id)
      onDeleted()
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
        <TextTitle
          title={text.title}
          onRename={(title) => void rename(title)}
          onDelete={() => setConfirmingDelete(true)}
        />
        {confirmingDelete && (
          <ConfirmDialog
            question="Delete this Text?"
            consequence="The Words you marked in it will be kept, with their original sentences."
            action="Delete Text"
            onConfirm={() => void remove()}
            onCancel={() => setConfirmingDelete(false)}
          />
        )}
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

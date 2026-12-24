import { useState } from 'react'
import type { Word } from '../../core/core'
import { useCoreAccess, useCoreQuery } from './core-access'
import { StatusLabel, WordDetails } from './WordDetails'

interface Props {
  word: Word
  onDelete: () => void
}

/** A Word to Review: its Korean stays hidden until the Word is clicked. */
export function HiddenWord({ word, onDelete }: Props) {
  const { attempt } = useCoreAccess()
  const [revealed, setRevealed] = useState(false)

  const toggle = () => {
    if (revealed) return setRevealed(false)
    void attempt(async () => {
      await window.recallo.openWord(word.id)
      setRevealed(true)
    })
  }

  return (
    <>
      <div className="word-row">
        <button className="written" aria-expanded={revealed} onClick={toggle}>
          {word.written}
        </button>
        <StatusLabel word={word} />
        <time dateTime={word.addedOn}>{word.addedOn}</time>
        <button aria-label={`Delete ${word.written}`} onClick={onDelete}>
          Delete
        </button>
      </div>
      {revealed && <RevealedWord id={word.id} />}
    </>
  )
}

function RevealedWord({ id }: { id: number }) {
  const word = useCoreQuery(() => window.recallo.getWord(id), [id])
  return word ? <WordDetails word={word} /> : null
}

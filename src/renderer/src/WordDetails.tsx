import { useState } from 'react'
import type { WordWithDetails } from '../../core/core'
import { DetailsEditor } from './DetailsEditor'

/** Everything known about one Word, with the Korean showing. */
export function WordDetails({ word }: { word: WordWithDetails }) {
  const [editing, setEditing] = useState(false)
  const { meanings, chunks } = word.details

  return (
    <div className="details">
      {word.sentence !== null && <blockquote>{word.sentence}</blockquote>}
      {editing ? (
        <DetailsEditor word={word} onDone={() => setEditing(false)} />
      ) : (
        <>
          {word.status !== 'ready' && <StatusLabel word={word} />}
          {meanings.map(({ korean, examples }, index) => (
            <div key={index}>
              <p className="korean" lang="ko">
                {korean}
              </p>
              <ul className="examples">
                {examples.map((example, position) => (
                  <li key={position}>{example}</li>
                ))}
              </ul>
            </div>
          ))}
          {chunks.length > 0 && (
            <div>
              <h3>Chunks</h3>
              <ul className="chunks">
                {chunks.map((chunk, index) => (
                  <li key={index}>{chunk}</li>
                ))}
              </ul>
            </div>
          )}
          <button onClick={() => setEditing(true)}>
            {word.status === 'ready' ? 'Edit' : 'Write Details'}
          </button>
        </>
      )}
    </div>
  )
}

export function StatusLabel({ word: { status } }: { word: { status: WordWithDetails['status'] } }) {
  if (status === 'ready') return null
  return (
    <span className="hint">{status === 'waiting' ? 'Waiting for Details' : 'Details failed'}</span>
  )
}

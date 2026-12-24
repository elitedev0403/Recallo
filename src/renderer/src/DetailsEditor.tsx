import { useState } from 'react'
import type { WordWithDetails } from '../../core/core'
import { useCoreAccess } from './core-access'

interface Props {
  word: WordWithDetails
  onDone: () => void
}

/** A Meaning as it is being typed, with one Example on each line. */
interface MeaningDraft {
  key: number
  korean: string
  examples: string
}

export function DetailsEditor({ word, onDone }: Props) {
  const { attempt } = useCoreAccess()
  const [meanings, setMeanings] = useState<MeaningDraft[]>(() => {
    const saved = word.details.meanings.length
      ? word.details.meanings
      : [{ korean: '', examples: [] }]
    return saved.map(({ korean, examples }, key) => ({ key, korean, examples: examples.join('\n') }))
  })
  const [chunks, setChunks] = useState(word.details.chunks.join('\n'))

  const isTextWord = word.sentence !== null
  const canAddMeaning = !isTextWord || meanings.length === 0

  const change = (key: number, changes: Partial<MeaningDraft>) =>
    setMeanings((current) =>
      current.map((meaning) => (meaning.key === key ? { ...meaning, ...changes } : meaning))
    )

  const save = () =>
    attempt(async () => {
      await window.recallo.saveDetails(word.id, {
        meanings: meanings.map(({ korean, examples }) => ({
          korean,
          examples: examples.split('\n')
        })),
        chunks: chunks.split('\n')
      })
      onDone()
    })

  return (
    <form
      className="details-editor"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {meanings.map(({ key, korean, examples }, index) => (
        <fieldset key={key}>
          <label>
            Meaning in Korean
            <input
              lang="ko"
              autoFocus={index === 0}
              required={examples.trim() !== ''}
              value={korean}
              onChange={(event) => change(key, { korean: event.target.value })}
            />
          </label>
          <label>
            Examples, one on each line
            <textarea
              rows={2}
              value={examples}
              onChange={(event) => change(key, { examples: event.target.value })}
            />
          </label>
          <button
            type="button"
            onClick={() => setMeanings(meanings.filter((meaning) => meaning.key !== key))}
          >
            Remove Meaning
          </button>
        </fieldset>
      ))}
      {canAddMeaning && (
        <button
          type="button"
          onClick={() =>
            setMeanings([
              ...meanings,
              { key: Math.max(-1, ...meanings.map(({ key }) => key)) + 1, korean: '', examples: '' }
            ])
          }
        >
          Add Meaning
        </button>
      )}
      <label>
        Chunks, one on each line
        <textarea rows={2} value={chunks} onChange={(event) => setChunks(event.target.value)} />
      </label>
      <div className="actions">
        <button className="primary">Save</button>
        <button type="button" onClick={onDone}>
          Cancel
        </button>
      </div>
    </form>
  )
}

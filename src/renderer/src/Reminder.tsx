import { useEffect, useState } from 'react'
import { useCoreAccess, useCoreQuery } from './core-access'
import { WordDetails } from './WordDetails'

/** Words to Review, picked once each time the main window opens. */
export function Reminder() {
  const { attempt, reportFailure } = useCoreAccess()
  const [pickedIds, setPickedIds] = useState<number[]>([])
  const [revealedId, setRevealedId] = useState<number | null>(null)

  useEffect(() => {
    window.recallo
      .pickReminder()
      .then((picked) => setPickedIds(picked.map(({ id }) => id)), reportFailure)
  }, [reportFailure])

  const found = useCoreQuery(
    () => Promise.all(pickedIds.map((id) => window.recallo.getWord(id))),
    [pickedIds]
  )
  const words = found?.filter((word) => word !== null) ?? []
  if (words.length === 0) return null

  const toggle = (id: number) => {
    if (id === revealedId) return setRevealedId(null)
    void attempt(async () => {
      await window.recallo.openWord(id)
      setRevealedId(id)
    })
  }
  const revealed = words.find(({ id }) => id === revealedId)

  return (
    <section className="reminder" aria-label="Reminder">
      <h2>Reminder</h2>
      <ul>
        {words.map((word) => (
          <li key={word.id}>
            <button aria-expanded={word.id === revealedId} onClick={() => toggle(word.id)}>
              {word.written}
            </button>
          </li>
        ))}
      </ul>
      {revealed && <WordDetails key={revealed.id} word={revealed} />}
    </section>
  )
}

import { useState } from 'react'
import { useCoreAccess } from './core-access'

export function AddWord() {
  const { attempt, notify } = useCoreAccess()
  const [typed, setTyped] = useState('')

  const add = () =>
    attempt(async () => {
      const result = await window.recallo.addStandaloneWord(typed)
      if (!result) return
      setTyped('')
      if (result.outcome === 'already-saved') notify(`“${result.word.written}” is already saved.`)
    })

  return (
    <form
      className="add-word"
      onSubmit={(event) => {
        event.preventDefault()
        void add()
      }}
    >
      <input
        aria-label="New Word"
        placeholder="Type an English word or expression"
        autoFocus
        value={typed}
        onChange={(event) => setTyped(event.target.value)}
      />
      <button className="primary" disabled={!typed.trim()}>
        Add Word
      </button>
    </form>
  )
}

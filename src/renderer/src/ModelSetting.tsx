import { useState } from 'react'
import { useCoreAccess, useCoreQuery } from './core-access'

export function ModelSetting() {
  const { attempt, notify } = useCoreAccess()
  const saved = useCoreQuery(() => window.recallo.getModel(), [])
  const [typed, setTyped] = useState<string | null>(null)
  if (saved === undefined) return null

  const save = () =>
    attempt(async () => {
      await window.recallo.saveModel(typed ?? saved)
      setTyped(null)
      notify('Model saved')
    })

  return (
    <>
      <h2>AI model</h2>
      <p>
        The Ollama model that fills in Details. It must be downloaded in Ollama first. Leave this
        blank to go back to the default.
      </p>
      <form
        className="actions"
        onSubmit={(event) => {
          event.preventDefault()
          void save()
        }}
      >
        <input
          aria-label="Model name"
          size={28}
          spellCheck={false}
          value={typed ?? saved}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button disabled={typed === null || typed.trim() === saved}>Save</button>
      </form>
    </>
  )
}

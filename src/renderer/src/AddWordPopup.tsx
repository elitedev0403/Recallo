import { useState } from 'react'
import { errorMessage } from '../../error-message'

const instructions = 'Enter to save, Esc to close'

/** The whole content of the popup window, which is hidden and shown again rather than reloaded. */
export function AddWordPopup() {
  const [typed, setTyped] = useState('')
  const [message, setMessage] = useState(instructions)

  const close = () => {
    setTyped('')
    setMessage(instructions)
    void window.recallo.closePopup()
  }

  const save = async () => {
    try {
      const result = await window.recallo.addStandaloneWord(typed)
      if (result?.outcome === 'added') close()
      else if (result) setMessage(`“${result.word.written}” is already saved.`)
    } catch (error) {
      setMessage(`Not saved: ${errorMessage(error)}`)
    }
  }

  return (
    <form
      className="popup"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
      onKeyDown={(event) => event.key === 'Escape' && close()}
      // Clicking beside the field must not take the cursor out of it.
      onMouseDown={(event) => event.target instanceof HTMLInputElement || event.preventDefault()}
    >
      <input
        aria-label="New Word"
        placeholder="Add a Word"
        autoFocus
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value)
          setMessage(instructions)
        }}
      />
      <p className="hint" role="status">
        {message}
      </p>
    </form>
  )
}

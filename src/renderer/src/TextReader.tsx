import { useState } from 'react'
import type { Text } from '../../core/core'

interface Props {
  text: Text
  onRename: (title: string) => void
}

export function TextReader({ text, onRename }: Props) {
  const [newTitle, setNewTitle] = useState<string | null>(null)

  return (
    <article>
      {newTitle === null ? (
        <header>
          <h1 title={text.title}>{text.title}</h1>
          <button onClick={() => setNewTitle(text.title)}>Rename</button>
        </header>
      ) : (
        <form
          className="rename"
          onSubmit={(event) => {
            event.preventDefault()
            onRename(newTitle)
            setNewTitle(null)
          }}
        >
          <input
            aria-label="Title"
            autoFocus
            value={newTitle}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setNewTitle(event.target.value)}
            onKeyDown={(event) => event.key === 'Escape' && setNewTitle(null)}
          />
          <button className="primary" disabled={!newTitle.trim()}>
            Save
          </button>
          <button type="button" onClick={() => setNewTitle(null)}>
            Cancel
          </button>
        </form>
      )}
      <time dateTime={text.addedOn}>{text.addedOn}</time>
      <div className="body">{text.body}</div>
    </article>
  )
}

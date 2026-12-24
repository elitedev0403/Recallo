import { useState } from 'react'

interface Props {
  title: string
  onRename: (title: string) => void
  onDelete: () => void
}

export function TextTitle({ title, onRename, onDelete }: Props) {
  const [newTitle, setNewTitle] = useState<string | null>(null)

  if (newTitle === null) {
    return (
      <header>
        <h1 title={title}>{title}</h1>
        <button onClick={() => setNewTitle(title)}>Rename</button>
        <button onClick={onDelete}>Delete</button>
      </header>
    )
  }

  return (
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
  )
}

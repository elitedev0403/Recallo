interface Props {
  draft: string
  onChange: (draft: string) => void
  onSave: () => void
}

export function NewText({ draft, onChange, onSave }: Props) {
  return (
    <form
      className="new-text"
      onSubmit={(event) => {
        event.preventDefault()
        onSave()
      }}
    >
      <h1>
        <label htmlFor="draft">New Text</label>
      </h1>
      <textarea
        id="draft"
        autoFocus
        placeholder="Paste English writing here"
        value={draft}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && event.ctrlKey) {
            event.preventDefault()
            event.currentTarget.form?.requestSubmit()
          }
        }}
      />
      <div className="actions">
        <button className="primary" disabled={!draft.trim()}>
          Save Text
        </button>
        <span className="hint">Ctrl+Enter</span>
      </div>
    </form>
  )
}

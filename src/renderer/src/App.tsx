import { useEffect, useState } from 'react'
import type { Text, TextSummary } from '../../core/core'
import { NewText } from './NewText'
import { TextReader } from './TextReader'

export function App() {
  const [texts, setTexts] = useState<TextSummary[]>([])
  const [openText, setOpenText] = useState<Text | null>(null)
  const [draft, setDraft] = useState('')
  const [failure, setFailure] = useState<string | null>(null)

  /** Runs one user action, showing a message if it fails. */
  const attempt = async (action: () => Promise<void>) => {
    try {
      await action()
      setFailure(null)
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error))
    }
  }

  const refreshList = async () => setTexts(await window.recallo.listTexts())

  useEffect(() => {
    void attempt(refreshList)
  }, [])

  const save = () =>
    attempt(async () => {
      const added = await window.recallo.addText(draft)
      if (!added) return
      setDraft('')
      setOpenText(added)
      await refreshList()
    })

  const open = (id: number) =>
    attempt(async () => setOpenText(await window.recallo.getText(id)))

  const rename = (id: number, title: string) =>
    attempt(async () => {
      const renamed = await window.recallo.renameText(id, title)
      setOpenText((current) => (current?.id === id ? renamed : current))
      await refreshList()
    })

  return (
    <div className="layout">
      <nav aria-label="Texts">
        <button className="primary" onClick={() => setOpenText(null)}>
          New Text
        </button>
        {texts.length === 0 && <p className="hint">Your saved Texts will appear here.</p>}
        <ul>
          {texts.map((text) => (
            <li key={text.id}>
              <button
                className="text-link"
                aria-current={text.id === openText?.id ? 'page' : undefined}
                title={text.title}
                onClick={() => void open(text.id)}
              >
                <span className="text-title">{text.title}</span>
                <time dateTime={text.addedOn}>{text.addedOn}</time>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <main>
        {failure && (
          <p className="failure" role="alert">
            Something went wrong: {failure}
          </p>
        )}
        {openText ? (
          <TextReader
            key={openText.id}
            text={openText}
            onRename={(title) => void rename(openText.id, title)}
          />
        ) : (
          <NewText draft={draft} onChange={setDraft} onSave={() => void save()} />
        )}
      </main>
    </div>
  )
}

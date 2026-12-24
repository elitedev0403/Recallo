import { useCallback, useEffect, useMemo, useState } from 'react'
import { CoreAccessContext, useCoreAccess, useCoreQuery } from './core-access'
import { NewText } from './NewText'
import { Reminder } from './Reminder'
import { Settings } from './Settings'
import { TextReader } from './TextReader'
import { WordList } from './WordList'

export function App() {
  const [revision, setRevision] = useState(0)
  const [failure, setFailure] = useState<string | null>(null)
  const [notice, setNotice] = useState<{ message: string } | null>(null)

  const reportFailure = useCallback((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error)
    // Electron puts the name of the internal channel in front.
    setFailure(message.replace(/^Error invoking remote method '.*?': (Error: )?/, ''))
  }, [])
  const attempt = useCallback(
    async (action: () => Promise<void>) => {
      try {
        await action()
        setFailure(null)
        setRevision((current) => current + 1)
      } catch (error) {
        reportFailure(error)
      }
    },
    [reportFailure]
  )
  const notify = useCallback((message: string) => setNotice({ message }), [])

  useEffect(() => window.recallo.onChanged(() => setRevision((current) => current + 1)), [])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(null), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  const access = useMemo(
    () => ({ attempt, reportFailure, notify, revision }),
    [attempt, reportFailure, notify, revision]
  )

  return (
    <CoreAccessContext value={access}>
      <MainWindow failure={failure} />
      <p className="notice" role="status">
        {notice?.message}
      </p>
    </CoreAccessContext>
  )
}

type View = { name: 'new-text' } | { name: 'words' } | { name: 'settings' } | { name: 'text'; id: number }

function MainWindow({ failure }: { failure: string | null }) {
  const { attempt } = useCoreAccess()
  const [view, setView] = useState<View>({ name: 'new-text' })
  const [draft, setDraft] = useState('')
  const texts = useCoreQuery(() => window.recallo.listTexts(), [])

  const save = () =>
    attempt(async () => {
      const added = await window.recallo.addText(draft)
      if (!added) return
      setDraft('')
      setView({ name: 'text', id: added.id })
    })

  return (
    <div className="layout">
      <nav aria-label="Main">
        <button className="primary" onClick={() => setView({ name: 'new-text' })}>
          New Text
        </button>
        <button
          aria-current={view.name === 'words' ? 'page' : undefined}
          onClick={() => setView({ name: 'words' })}
        >
          Words
        </button>
        {texts?.length === 0 && <p className="hint">Your saved Texts will appear here.</p>}
        <ul aria-label="Texts">
          {texts?.map((text) => (
            <li key={text.id}>
              <button
                className="text-link"
                aria-current={view.name === 'text' && text.id === view.id ? 'page' : undefined}
                title={text.title}
                onClick={() => setView({ name: 'text', id: text.id })}
              >
                <span className="text-title">{text.title}</span>
                <time dateTime={text.addedOn}>{text.addedOn}</time>
              </button>
            </li>
          ))}
        </ul>
        <button
          className="settings-link"
          aria-current={view.name === 'settings' ? 'page' : undefined}
          onClick={() => setView({ name: 'settings' })}
        >
          Settings
        </button>
      </nav>
      <main>
        {failure && (
          <p className="failure" role="alert">
            Something went wrong: {failure}
          </p>
        )}
        <Reminder />
        {view.name === 'text' && (
          <TextReader
            key={view.id}
            id={view.id}
            onDeleted={() => setView({ name: 'new-text' })}
          />
        )}
        {view.name === 'words' && <WordList texts={texts ?? []} />}
        {view.name === 'settings' && <Settings />}
        {view.name === 'new-text' && (
          <NewText draft={draft} onChange={setDraft} onSave={() => void save()} />
        )}
      </main>
    </div>
  )
}

import { useCoreAccess, useCoreQuery } from './core-access'
import { WordDetails } from './WordDetails'

interface Props {
  id: number
  onClose: () => void
}

export function WordSidebar({ id, onClose }: Props) {
  const { attempt } = useCoreAccess()
  const word = useCoreQuery(() => window.recallo.getWord(id), [id])

  if (!word) return null

  const unmark = () =>
    attempt(async () => {
      await window.recallo.deleteWord(id)
      onClose()
    })

  return (
    <aside aria-label="Word">
      <header>
        <h2>{word.written}</h2>
        <button onClick={onClose} aria-label="Close sidebar">
          ✕
        </button>
      </header>
      <WordDetails word={word} />
      <button onClick={() => void unmark()}>Unmark</button>
    </aside>
  )
}

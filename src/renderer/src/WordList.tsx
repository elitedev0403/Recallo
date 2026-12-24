import { AddWord } from './AddWord'
import { useCoreAccess, useCoreQuery } from './core-access'
import { HiddenWord } from './HiddenWord'

export function WordList() {
  const { attempt } = useCoreAccess()
  const words = useCoreQuery(() => window.recallo.listWords(), [])

  const remove = (id: number) => attempt(() => window.recallo.deleteWord(id))

  return (
    <section className="words">
      <h1>Words</h1>
      <AddWord />
      {words?.length === 0 && <p className="hint">Your saved Words will appear here.</p>}
      <ul className="word-list" aria-label="Words">
        {words?.map((word) => (
          <li key={word.id}>
            <HiddenWord word={word} onDelete={() => void remove(word.id)} />
          </li>
        ))}
      </ul>
    </section>
  )
}

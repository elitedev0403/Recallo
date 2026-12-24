import { useState } from 'react'
import type { TextSummary, WordFilter } from '../../core/core'
import { AddWord } from './AddWord'
import { useCoreAccess, useCoreQuery } from './core-access'
import { HiddenWord } from './HiddenWord'
import { WordFilters } from './WordFilters'

export function WordList({ texts }: { texts: TextSummary[] }) {
  const { attempt } = useCoreAccess()
  const [filter, setFilter] = useState<WordFilter>({})
  const words = useCoreQuery(() => window.recallo.listWords(filter), [filter])
  const filtering = filter.dates !== undefined || filter.textId !== undefined

  const remove = (id: number) => attempt(() => window.recallo.deleteWord(id))

  return (
    <section className="words">
      <h1>Words</h1>
      <AddWord />
      <WordFilters filter={filter} texts={texts} onChange={setFilter} />
      {words?.length === 0 && (
        <p className="hint">
          {filtering ? 'No Words match this filter.' : 'Your saved Words will appear here.'}
        </p>
      )}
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

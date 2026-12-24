import type { DateFilter, TextSummary, WordFilter } from '../../core/core'

interface Props {
  filter: WordFilter
  texts: TextSummary[]
  onChange: (filter: WordFilter) => void
}

/** What the date boxes start from: the current local day, in the form they use. */
const today = () => new Date().toLocaleDateString('sv')

export function WordFilters({ filter: { dates, textId }, texts, onChange }: Props) {
  const changeDates = (changed: DateFilter | undefined) => onChange({ dates: changed, textId })

  const changePeriod = (period: string) => {
    if (period === 'today' || period === 'week') changeDates({ period })
    else if (period === 'range') changeDates({ period, from: today(), to: today() })
    else changeDates(undefined)
  }

  return (
    <div className="filters" role="group" aria-label="Filter Words">
      <label>
        Added
        <select value={dates?.period ?? 'any'} onChange={(event) => changePeriod(event.target.value)}>
          <option value="any">Any time</option>
          <option value="today">Today</option>
          <option value="week">This week</option>
          <option value="range">Custom range</option>
        </select>
      </label>
      {dates?.period === 'range' && (
        <>
          <label>
            From
            <input
              type="date"
              required
              max={dates.to}
              value={dates.from}
              onChange={({ target: { value } }) => value && changeDates({ ...dates, from: value })}
            />
          </label>
          <label>
            To
            <input
              type="date"
              required
              min={dates.from}
              value={dates.to}
              onChange={({ target: { value } }) => value && changeDates({ ...dates, to: value })}
            />
          </label>
        </>
      )}
      <label>
        Text
        <select
          value={textId ?? ''}
          onChange={({ target: { value } }) =>
            onChange({ dates, textId: value ? Number(value) : undefined })
          }
        >
          <option value="">All Words</option>
          {texts.map((text) => (
            <option key={text.id} value={text.id}>
              {text.title}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

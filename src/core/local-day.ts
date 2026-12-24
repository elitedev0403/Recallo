/** The calendar day in the PC's own time zone, as YYYY-MM-DD. */
export function localDay(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** The Monday to Sunday week that a moment falls in, as local calendar days. */
export function localWeek(date: Date): { from: string; to: string } {
  const daysSinceMonday = (date.getDay() + 6) % 7
  const dayOfWeek = (index: number) =>
    localDay(
      new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday + index)
    )
  return { from: dayOfWeek(0), to: dayOfWeek(6) }
}

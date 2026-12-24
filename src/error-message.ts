/** What went wrong, without the internal channel name that Electron puts in front. */
export const errorMessage = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).replace(
    /^Error invoking remote method '.*?': (Error: )?/,
    ''
  )

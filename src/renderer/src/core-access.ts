import { createContext, useContext, useEffect, useState, type DependencyList } from 'react'

interface CoreAccess {
  /** Runs one user action, then refreshes what is on screen, or shows a message if it fails. */
  attempt: (action: () => Promise<void>) => Promise<void>
  reportFailure: (error: unknown) => void
  /** Shows a short message that disappears by itself. */
  notify: (message: string) => void
  /** Changes whenever saved data may have changed. */
  revision: number
}

export const CoreAccessContext = createContext<CoreAccess | null>(null)

export function useCoreAccess(): CoreAccess {
  const access = useContext(CoreAccessContext)
  if (!access) throw new Error('CoreAccessContext is missing')
  return access
}

/** The latest result of a Core query, or undefined until it first arrives. */
export function useCoreQuery<T>(load: () => Promise<T>, inputs: DependencyList): T | undefined {
  const { revision, reportFailure } = useCoreAccess()
  const [result, setResult] = useState<T>()

  useEffect(() => {
    let superseded = false
    load().then((loaded) => {
      if (!superseded) setResult(loaded)
    }, reportFailure)
    return () => {
      superseded = true
    }
  }, [revision, ...inputs])

  return result
}

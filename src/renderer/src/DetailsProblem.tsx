import type { DetailsProblem as Problem } from '../../core/details-queue'
import { useCoreAccess, useCoreQuery } from './core-access'

/** Says why waiting Words aren't being filled in and what to do about it. */
export function DetailsProblem() {
  const { attempt } = useCoreAccess()
  const problem = useCoreQuery(() => window.recallo.getDetailsProblem(), [])
  if (!problem) return null

  return (
    <section className="details-problem" role="status">
      <h2>Details are not being filled in</h2>
      <Advice problem={problem} />
      <p className="hint">Your Words are saved, and everything else keeps working.</p>
      <button onClick={() => void attempt(() => window.recallo.tryFillingAgain())}>
        Try again
      </button>
    </section>
  )
}

function Advice({ problem: { reason, message, model } }: { problem: Problem }) {
  switch (reason) {
    case 'not-running':
      return (
        <p>
          Recallo can't reach Ollama. Start Ollama from the Start menu, or install it from
          ollama.com if you don't have it.
        </p>
      )
    case 'model-missing':
      return (
        <p>
          Ollama doesn't have the model <code>{model}</code>. Run <code>ollama pull {model}</code>{' '}
          in a terminal, or choose another model in Settings.
        </p>
      )
    case 'other':
      return <p>Something went wrong: {message}</p>
  }
}

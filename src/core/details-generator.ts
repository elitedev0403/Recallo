export interface DetailsRequest {
  written: string
  /** The original sentence of a Text Word; null for a Standalone Word. */
  sentence: string | null
  model: string
  signal: AbortSignal
}

export type DetailsProblemReason = 'not-running' | 'model-missing' | 'other'

export type DetailsResponse =
  /** The model's own words, not yet validated. */
  | { outcome: 'answered'; answer: string }
  | { outcome: 'unavailable'; reason: DetailsProblemReason; message: string }

/** The AI model that writes Details. */
export interface DetailsGenerator {
  /** Asking again about the same Word can give a different answer. May reject once the signal is aborted. */
  generate(request: DetailsRequest): Promise<DetailsResponse>
  /** Unloads the model from memory. */
  release(model: string): Promise<void>
}

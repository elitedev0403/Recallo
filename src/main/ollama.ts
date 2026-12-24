import type { DetailsGenerator, DetailsRequest, DetailsResponse } from '../core/details-generator'

const OLLAMA = 'http://127.0.0.1:11434'
/** Long enough to load the model from a slow disk. */
const ANSWER_TIMEOUT = 120_000
const RELEASE_TIMEOUT = 10_000
/** Unloads the model even if Recallo is killed before it can ask for that. */
const KEEP_ALIVE = '1m'

// The prompt, structure and settings are the ones the models were compared with in issue #8.
const system = `You write entries for an English vocabulary app used by a Korean speaker.
Answer only with JSON. For the word "bank" in the sentence "We walked along the bank of the river.", a good answer is:
{"meanings":[{"sense":"the land beside a river","korean":"강둑","examples":["Two boys were fishing from the bank."]}],"chunks":["river bank","the opposite bank","on the bank of"]}
- sense: a few English words saying what the word means here. When a sentence is given, use the sense in that sentence, not the word's most common one.
- korean: the natural Korean dictionary equivalent of that sense, in Hangul only. Verbs end in -다.
- examples: one new, simple sentence in English, about a different situation from the given sentence, using the word in the same sense.
- chunks: 2 to 4 common English combinations of 2 to 5 words that contain the word.`

const promptFor = ({ written, sentence }: DetailsRequest) =>
  sentence !== null
    ? `Word: ${written}\nSentence: ${sentence}\nGive exactly one meaning: the one the word has in this sentence.`
    : `Word: ${written}\nGive its most common distinct meanings, from 1 to 3, most common first. Do not list near-synonyms separately.`

const schemaFor = ({ sentence }: DetailsRequest) => ({
  type: 'object',
  properties: {
    meanings: {
      type: 'array',
      minItems: 1,
      maxItems: sentence !== null ? 1 : 3,
      items: {
        type: 'object',
        properties: {
          // Not stored: writing the sense first helps the model choose the right Korean.
          sense: { type: 'string' },
          korean: { type: 'string' },
          examples: { type: 'array', minItems: 1, maxItems: 1, items: { type: 'string' } }
        },
        required: ['sense', 'korean', 'examples']
      }
    },
    chunks: { type: 'array', minItems: 2, maxItems: 4, items: { type: 'string' } }
  },
  required: ['meanings', 'chunks']
})

const post = (path: string, body: object, signal: AbortSignal) =>
  fetch(`${OLLAMA}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  })

/** A new seed each time, so that retrying a failed Word doesn't bring back the same answer. */
const randomSeed = () => Math.floor(Math.random() * 2 ** 31)

/** Ollama describes problems as {"error": "..."}. */
function problemIn(body: string): string {
  try {
    return (JSON.parse(body) as { error?: string }).error ?? body
  } catch {
    return body
  }
}

async function ask(request: DetailsRequest, signal: AbortSignal): Promise<DetailsResponse> {
  const response = await post(
    '/api/chat',
    {
      model: request.model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: promptFor(request) }
      ],
      format: schemaFor(request),
      stream: false,
      think: false,
      keep_alive: KEEP_ALIVE,
      options: { temperature: 0.2, num_ctx: 2048, num_predict: 600, seed: randomSeed() }
    },
    signal
  )
  if (response.ok) {
    const { message } = (await response.json()) as { message: { content: string } }
    return { outcome: 'answered', answer: message.content }
  }
  const problem = problemIn(await response.text())
  return {
    outcome: 'unavailable',
    reason: response.status === 404 ? 'model-missing' : 'other',
    message: problem || `Ollama answered with status ${response.status}.`
  }
}

/** Writes Details with a model running in Ollama on this PC. */
export const ollama: DetailsGenerator = {
  async generate(request) {
    const timeout = AbortSignal.timeout(ANSWER_TIMEOUT)
    try {
      return await ask(request, AbortSignal.any([request.signal, timeout]))
    } catch (error) {
      if (request.signal.aborted) throw error
      if (timeout.aborted) {
        return { outcome: 'unavailable', reason: 'other', message: 'The model took too long.' }
      }
      const cause = error instanceof Error ? (error.cause as { code?: string } | undefined) : null
      return {
        outcome: 'unavailable',
        reason: cause?.code === 'ECONNREFUSED' ? 'not-running' : 'other',
        message: String(error)
      }
    }
  },
  async release(model) {
    const response = await post(
      '/api/generate',
      { model, keep_alive: 0 },
      AbortSignal.timeout(RELEASE_TIMEOUT)
    )
    await response.text()
  }
}

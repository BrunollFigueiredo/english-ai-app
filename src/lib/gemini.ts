import Groq from 'groq-sdk'

const apiKey = import.meta.env.VITE_GROQ_API_KEY as string

if (!apiKey) {
  console.warn('[groq] VITE_GROQ_API_KEY não configurada — chamadas à IA falharão.')
}

const groq = new Groq({ apiKey: apiKey ?? '', dangerouslyAllowBrowser: true })

const MODEL = 'llama-3.3-70b-versatile'
const TIMEOUT_MS = 30000 // 30 segundos

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout: API não respondeu em ${ms / 1000}s`)), ms)
    ),
  ])
}

/**
 * Chama a Groq API com um prompt de usuário e system prompt opcional.
 */
export async function callGemini(
  userPrompt: string,
  systemPrompt?: string,
): Promise<string> {
  const messages: Groq.Chat.ChatCompletionMessageParam[] = []

  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt })
  }
  messages.push({ role: 'user', content: userPrompt })

  const completion = await withTimeout(
    groq.chat.completions.create({
      model: MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 512,
    }),
    TIMEOUT_MS
  )

  return completion.choices[0]?.message?.content ?? ''
}

/**
 * Chama a Groq API e faz parse automático do JSON retornado.
 */
export async function callGeminiJSON<T>(
  userPrompt: string,
  systemPrompt?: string,
): Promise<T> {
  const jsonSystemPrompt =
    (systemPrompt ?? '') +
    '\n\nIMPORTANT: Respond ONLY with valid JSON. No markdown, no code blocks, no text outside the JSON object.'

  const messages: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: jsonSystemPrompt },
    { role: 'user', content: userPrompt },
  ]

  const completion = await withTimeout(
    groq.chat.completions.create({
      model: MODEL,
      messages,
      temperature: 0.3,
      max_tokens: 512,
      response_format: { type: 'json_object' },
    }),
    TIMEOUT_MS
  )

  const raw = completion.choices[0]?.message?.content ?? '{}'

  try {
    return JSON.parse(raw) as T
  } catch {
    throw new Error(`Groq retornou JSON inválido: ${raw.slice(0, 200)}`)
  }
}

/**
 * Cria uma sessão de chat multi-turno.
 * Retorna um objeto compatível com o padrão usado no assessmentSkill.
 */
export function createChatSession(systemPrompt: string) {
  const history: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
  ]

  return {
    sendMessage: async (text: string): Promise<{ response: { text: () => string } }> => {
      history.push({ role: 'user', content: text })

      const completion = await groq.chat.completions.create({
        model: MODEL,
        messages: history,
        temperature: 0.7,
        max_tokens: 2048,
      })

      const reply = completion.choices[0]?.message?.content ?? ''
      history.push({ role: 'assistant', content: reply })

      return { response: { text: () => reply } }
    },
  }
}

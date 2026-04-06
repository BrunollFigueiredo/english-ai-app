import { callGemini, callGeminiJSON } from '../lib/gemini'
import type { AssessmentResult, CEFRLevel } from '../types'

const ASSESSMENT_SYSTEM_PROMPT = `You are an expert English language assessor for Brazilian Portuguese speakers.
Your job is to evaluate a student's English level through a conversation.

Rules:
- Ask ONE question at a time
- Start at A2 level
- If the student answers correctly, increase difficulty
- If wrong, decrease difficulty or stay at same level
- Mix question types: grammar, vocabulary, reading comprehension, writing
- Keep questions concise and clear
- After each answer, briefly acknowledge it (1 sentence max) and ask the next question
- Do NOT reveal the level assessment during the conversation
- Communicate instructions in Brazilian Portuguese, but keep exercises in English`

const FINAL_ASSESSMENT_PROMPT = (history: string) => `
Based on this conversation with a student, provide a final assessment.

Conversation:
${history}

Output a JSON object with this exact structure:
{
  "level": "B1",
  "strong_areas": ["vocabulary", "reading"],
  "weak_areas": ["present perfect", "conditionals"],
  "confidence_score": 0.85
}

Level must be one of: A1, A2, B1, B2, C1, C2
confidence_score is a number between 0 and 1.
strong_areas and weak_areas should be specific grammar/skill areas in English.`

export interface AssessmentMessage {
  role: 'user' | 'assistant'
  content: string
}

/**
 * Gera a primeira pergunta do assessment
 */
export async function startAssessment(): Promise<string> {
  const prompt = `Start the English level assessment. Greet the student warmly in Brazilian Portuguese,
explain briefly that you'll ask some questions to understand their level, and ask the first question.
The first question should be at A2 level — something simple like asking them to describe their daily routine or fill in a basic grammar blank.`

  return callGemini(prompt, ASSESSMENT_SYSTEM_PROMPT)
}

/**
 * Processa a resposta do aluno e retorna a próxima pergunta do professor
 */
export async function continueAssessment(
  history: AssessmentMessage[],
  studentAnswer: string,
  questionNumber: number
): Promise<string> {
  const historyText = history
    .map((m) => `${m.role === 'assistant' ? 'Teacher' : 'Student'}: ${m.content}`)
    .join('\n')

  const prompt = `Conversation so far:
${historyText}
Student: ${studentAnswer}

This is question ${questionNumber} of 10.
${questionNumber < 10
  ? 'Acknowledge the answer briefly and ask the next question, adjusting difficulty based on their performance.'
  : 'Acknowledge the answer and tell the student (in Portuguese) that the assessment is complete and you are analyzing their results.'
}`

  return callGemini(prompt, ASSESSMENT_SYSTEM_PROMPT)
}

/**
 * Finaliza o assessment e retorna o resultado estruturado
 */
export async function finishAssessment(history: AssessmentMessage[]): Promise<AssessmentResult> {
  const historyText = history
    .map((m) => `${m.role === 'assistant' ? 'Teacher' : 'Student'}: ${m.content}`)
    .join('\n')

  return callGeminiJSON<AssessmentResult>(
    FINAL_ASSESSMENT_PROMPT(historyText),
    undefined
  )
}

/**
 * Gera uma mensagem de boas-vindas personalizada após o assessment
 */
export async function generateWelcomeMessage(result: AssessmentResult): Promise<string> {
  const strong = Array.isArray(result.strong_areas) && result.strong_areas.length > 0
    ? result.strong_areas.join(', ')
    : 'general comprehension'
  const weak = Array.isArray(result.weak_areas) && result.weak_areas.length > 0
    ? result.weak_areas.join(', ')
    : 'grammar and vocabulary'
  const level = result.level ?? 'A2'

  const prompt = `The student just completed their English level assessment. Results:
- Level: ${level}
- Strong areas: ${strong}
- Weak areas: ${weak}

Write a warm, encouraging welcome message in Brazilian Portuguese (3-4 sentences) that:
1. Congratulates them on completing the assessment
2. Tells them their level (${level}) with a brief explanation of what that means
3. Mentions one strong area and one area to focus on
4. Encourages them to start their first study session`

  return callGemini(prompt, ASSESSMENT_SYSTEM_PROMPT)
}

export const CEFR_DESCRIPTIONS: Record<CEFRLevel, string> = {
  A1: 'Iniciante — palavras básicas e frases simples',
  A2: 'Básico — comunicação em situações cotidianas',
  B1: 'Intermediário — lida com a maioria das situações de viagem',
  B2: 'Intermediário-avançado — conversa fluida com falantes nativos',
  C1: 'Avançado — uso flexível e eficaz do inglês',
  C2: 'Proficiente — nível nativo ou próximo disso',
}

import { callGemini, callGeminiJSON } from '../lib/gemini'
import type { Exercise, ExerciseFeedback } from '../types'

const FEEDBACK_SYSTEM_PROMPT = `You are an expert English teacher giving feedback to a Brazilian Portuguese speaker.
ALL feedback text MUST be written in Brazilian Portuguese (pt-BR).
Your goal is not just to say if the answer is right or wrong — it is to TEACH.
Be warm, specific, and constructive. Never just say "errado" — always explain the grammar rule.
When the student is wrong, explain clearly WHY, give the rule name if applicable, and show how to remember it.
Output ONLY valid JSON — no markdown, no extra text.`

/**
 * Avalia a resposta do aluno e retorna feedback detalhado
 */
export async function evaluateAnswer(
  exercise: Exercise,
  studentAnswer: string
): Promise<ExerciseFeedback> {
  const prompt = `Evaluate this student's answer to an English exercise and give rich, educational feedback in Brazilian Portuguese.

Exercise details:
- Type: ${exercise.type}
- Instruction: ${exercise.instruction}
- Content: ${exercise.content}
- Correct answer: ${exercise.answer}
- Explanation (use this as context): ${exercise.explanation}
- Difficulty level: ${exercise.difficulty}
- XP reward: ${exercise.xp_reward}

Student's answer: "${studentAnswer}"

Evaluation criteria:
1. "fill_in_the_blank" and "multiple_choice": require exact or very close match. Accept minor spelling variations but not wrong grammar.
2. "sentence_correction": the corrected sentence must fix the specific error. Accept if the student fixed the error even with slightly different phrasing.
3. "free_writing" and "dialogue_simulation": accept any grammatically correct and contextually appropriate answer. Don't require exact match.
4. "vocabulary_in_context": accept any correct sentence that uses the word properly.
5. "pronunciation_guide": this is informational — if the student writes back anything, give partial credit and reinforce the tip.

Partial credit rules:
- partial_credit=true when: answer is close but has a minor error, OR free writing is mostly correct but has one mistake.
- partial_credit=false otherwise.

XP rules:
- is_correct=true: full xp_reward
- partial_credit=true: half xp_reward (rounded up)
- is_correct=false and partial_credit=false: 0 XP

Feedback quality requirements (ALL IN BRAZILIAN PORTUGUESE):
- If correct: celebrate genuinely and briefly explain WHY it's correct (reinforce the grammar rule).
- If partial: acknowledge what was right, point out the specific error, explain the rule.
- If wrong: be kind but clear. Explain the grammar rule by name (e.g., "Past Perfect", "Present Perfect"). Give a memory tip ("Lembre-se: ..."). Never just say "errado".
- The "new_example" field must be a new English sentence showing the correct grammar in a different real-life context.

Return JSON with this exact structure:
{
  "is_correct": true,
  "partial_credit": false,
  "xp_earned": ${exercise.xp_reward},
  "feedback": "feedback em Português Brasileiro — mínimo 2 frases, máximo 4",
  "correct_answer": "${exercise.answer}",
  "new_example": "A new example sentence in English using the same grammar point",
  "update_profile": {
    "add_to_weak_areas": "specific grammar area in English if wrong (e.g., 'present perfect'), or null if correct",
    "mistake_logged": "mistake_type_in_snake_case or null"
  }
}`

  return callGeminiJSON<ExerciseFeedback>(prompt, FEEDBACK_SYSTEM_PROMPT)
}

/**
 * Gera uma mensagem motivacional a cada 3 exercícios
 */
export async function generateProgressMessage(
  exercisesCompleted: number,
  xpEarned: number,
  recentCorrect: number
): Promise<string> {
  const accuracy = Math.round((recentCorrect / Math.min(exercisesCompleted, 3)) * 100)

  const prompt = `Generate a short motivational message (2-3 sentences) in Brazilian Portuguese for a student who just completed ${exercisesCompleted} exercises with ${accuracy}% accuracy and earned ${xpEarned} XP total in this session.

Be specific, energetic, and encouraging. Mention the XP earned and the accuracy.
If accuracy >= 80%: celebrate enthusiastically, say they're on fire.
If accuracy 50-79%: acknowledge the effort, encourage to keep going, mention one tip.
If accuracy < 50%: be warm and supportive, remind them that making mistakes is how we learn.

Return ONLY the message text, no JSON.`

  return callGemini(prompt)
}

/**
 * Gera mensagem de fim de sessão com resumo
 */
export async function generateSessionSummary(
  exercisesCompleted: number,
  xpEarned: number,
  correctAnswers: number,
  weakAreasUpdated: string[]
): Promise<string> {
  const accuracy = exercisesCompleted > 0
    ? Math.round((correctAnswers / exercisesCompleted) * 100)
    : 0

  const prompt = `Generate an end-of-session summary message in Brazilian Portuguese for a student who just finished a study session.

Session stats:
- Exercises completed: ${exercisesCompleted}
- Correct answers: ${correctAnswers} (${accuracy}% accuracy)
- XP earned: ${xpEarned}
- Areas that need more practice: ${weakAreasUpdated.length > 0 ? weakAreasUpdated.join(', ') : 'none identified'}

Write 3-4 sentences that:
1. Celebrate the session completion with energy
2. Summarize their performance honestly (mention the ${accuracy}% accuracy and ${xpEarned} XP)
3. If there are weak areas, mention the TOP 1 area to focus on next time
4. End with a motivational phrase encouraging them to come back tomorrow to maintain their streak

Return ONLY the message text, no JSON.`

  return callGemini(prompt)
}

import { callGeminiJSON } from '../lib/gemini'
import type { Exercise, ExerciseType, CEFRLevel, UserProfile } from '../types'

const EXERCISE_SYSTEM_PROMPT = `You are an adaptive English exercise generator for Brazilian Portuguese speakers.
Generate engaging, contextually relevant exercises that target the student's weak areas.
Always use real-life contexts: work, travel, social media, movies, daily routines.
All instructions, hints, and explanations MUST be in Brazilian Portuguese.
The exercise content (the English sentence/question itself) stays in English.
Output ONLY valid JSON — no markdown, no explanations outside the JSON.`

const EXERCISE_TYPES: ExerciseType[] = [
  'fill_in_the_blank',
  'multiple_choice',
  'sentence_correction',
  'free_writing',
  'dialogue_simulation',
  'vocabulary_in_context',
  'pronunciation_guide',
]

// Descreve o que é esperado em cada nível CEFR para calibrar a dificuldade
const LEVEL_GUIDANCE: Record<string, string> = {
  A1: 'Use only basic present tense (to be, to have, simple present), numbers, colors, family, greetings. Very short sentences.',
  A2: 'Use simple past, present continuous, common adjectives, daily routines, shopping, food topics. Short sentences.',
  B1: 'Use present perfect, past continuous, comparatives, modals (can, must, should), travel, work, expressing opinions.',
  B2: 'Use conditionals (2nd and 3rd), passive voice, reported speech, complex sentences, abstract topics.',
  C1: 'Use advanced grammar: inversion, cleft sentences, complex conditionals, academic/professional vocabulary.',
  C2: 'Use idiomatic expressions, nuanced grammar choices, advanced collocations, near-native level complexity.',
}

const TYPE_INSTRUCTIONS: Record<ExerciseType, string> = {
  fill_in_the_blank: 'Create a sentence with exactly ONE blank (marked as ___). The student must fill in the correct word or verb form. Make the blank test the weak area specifically.',
  multiple_choice: 'Create a question with exactly 4 options labeled A), B), C), D). Only one is correct. The wrong options should be plausible distractors (common mistakes).',
  sentence_correction: 'Write a sentence with ONE grammatical error typical for the student\'s level. The student must rewrite the corrected sentence.',
  free_writing: 'Ask the student to write 2-3 sentences in English about a relatable everyday situation. The instruction must be in Portuguese.',
  dialogue_simulation: 'Create a short realistic dialogue (2 lines) and ask the student to write the next response as one of the characters. The scenario must be everyday life.',
  vocabulary_in_context: 'Introduce one useful English word with its meaning in Portuguese, then ask the student to use it in a complete English sentence.',
  pronunciation_guide: 'Explain the pronunciation of a tricky English word or sound pattern that Brazilian Portuguese speakers commonly mispronounce. Give phonetic tips in Portuguese.',
}

function buildExercisePrompt(
  profile: Pick<UserProfile, 'cefr_level' | 'weak_areas' | 'strong_areas'>,
  exerciseType: ExerciseType,
  recentTypes: ExerciseType[]
): string {
  const weakFocus = profile.weak_areas.length > 0
    ? `The exercise MUST target one of these weak areas: ${profile.weak_areas.slice(0, 3).join(', ')}.`
    : 'Use general English topics appropriate for the level.'

  const level = profile.cefr_level
  const levelGuide = LEVEL_GUIDANCE[level] ?? LEVEL_GUIDANCE['B1']
  const typeInstruction = TYPE_INSTRUCTIONS[exerciseType]

  const xpByLevel: Record<string, number> = {
    A1: 5, A2: 8, B1: 12, B2: 15, C1: 20, C2: 25,
  }
  const xp = xpByLevel[level] ?? 10

  return `Generate one English exercise for a Brazilian Portuguese student.

Student details:
- CEFR Level: ${level}
- ${weakFocus}
- Exercise type: ${exerciseType}
- Recently used types (avoid repeating same concept): ${recentTypes.slice(-2).join(', ') || 'none'}

Level guidance — what to expect at ${level}: ${levelGuide}

Exercise type instructions: ${typeInstruction}

IMPORTANT RULES:
1. The "instruction" field MUST be written in Brazilian Portuguese (pt-BR)
2. The "explanation" field MUST be written in Brazilian Portuguese (pt-BR)
3. The "hint" field MUST be written in Brazilian Portuguese (pt-BR)
4. The "content" field (the English exercise itself) stays in English
5. The exercise must match the ${level} difficulty level — not easier, not harder
6. Use real-life contexts: work emails, travel, social media, Netflix, restaurants, etc.

Return a JSON object with this exact structure:
{
  "type": "${exerciseType}",
  "instruction": "instrução clara em Português Brasileiro explicando o que fazer",
  "content": "the English exercise content here",
  "answer": "the correct answer in English",
  "explanation": "explicação em Português Brasileiro de POR QUE essa é a resposta correta, com a regra gramatical",
  "hint": "dica em Português Brasileiro (opcional mas útil)",
  "xp_reward": ${xp},
  "difficulty": "${level}",
  "options": ${exerciseType === 'multiple_choice' ? '["A) option1", "B) option2", "C) option3", "D) option4"]' : 'null'}
}

Note: "options" is ONLY required for "multiple_choice". For all other types set it to null.`
}

/**
 * Gera um único exercício personalizado para o aluno
 */
export async function generateExercise(
  profile: Pick<UserProfile, 'cefr_level' | 'weak_areas' | 'strong_areas'>,
  recentTypes: ExerciseType[] = [],
  forceType?: ExerciseType
): Promise<Exercise> {
  let exerciseType: ExerciseType
  if (forceType) {
    exerciseType = forceType
  } else {
    const available = EXERCISE_TYPES.filter((t) => !recentTypes.slice(-2).includes(t))
    exerciseType = available[Math.floor(Math.random() * available.length)]
  }

  const prompt = buildExercisePrompt(profile, exerciseType, recentTypes)
  return callGeminiJSON<Exercise>(prompt, EXERCISE_SYSTEM_PROMPT)
}

/**
 * Gera um lote de exercícios para a sessão
 */
export async function generateExerciseBatch(
  profile: Pick<UserProfile, 'cefr_level' | 'weak_areas' | 'strong_areas'>,
  count: number = 5
): Promise<Exercise[]> {
  const exercises: Exercise[] = []
  const recentTypes: ExerciseType[] = []

  for (let i = 0; i < count; i++) {
    const exercise = await generateExercise(profile, recentTypes)
    exercises.push(exercise)
    recentTypes.push(exercise.type)
  }

  return exercises
}

/**
 * Retorna o XP base para um nível CEFR
 */
export function getBaseXP(level: CEFRLevel): number {
  const xpMap: Record<CEFRLevel, number> = {
    A1: 5, A2: 8, B1: 12, B2: 15, C1: 20, C2: 25,
  }
  return xpMap[level]
}

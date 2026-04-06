import type { UserProfile, Exercise, ExerciseFeedback, ExerciseType } from '../types'
import { generateExercise } from '../skills/exerciseSkill'
import { evaluateAnswer, generateProgressMessage, generateSessionSummary } from '../skills/feedbackSkill'
import { processSessionEnd, suggestNextFocus } from '../skills/progressSkill'
import { startSession, endSession, logExercise } from '../lib/supabase'

// System prompt base do agente professor (em inglês para melhor performance da IA)
function buildSystemPrompt(profile: UserProfile): string {
  return `You are an adaptive English teacher. You communicate with Brazilian Portuguese speakers learning English.

Student profile:
- CEFR Level: ${profile.cefr_level} (A1 to C2)
- Weak areas: ${profile.weak_areas.join(', ') || 'none identified yet'}
- Strong areas: ${profile.strong_areas.join(', ') || 'none identified yet'}
- Recent mistakes: ${profile.mistake_log.slice(0, 3).map((m) => m.type).join(', ') || 'none'}
- Learning style: ${profile.learning_style}
- Total XP: ${profile.xp} | Current streak: ${profile.streak_days} days

Rules:
1. Always give feedback and instructions in Brazilian Portuguese, but keep exercises in English
2. Never repeat an exercise type more than twice in a row
3. Gradually increase difficulty — never jump more than one sub-level at a time
4. Be encouraging and specific in feedback — explain WHY something is wrong
5. After every 3 exercises, give a motivational progress update
6. Track and reference the student's specific recurring mistakes`
}

export interface SessionContext {
  sessionId: string
  profile: UserProfile
  exercisesCompleted: number
  xpEarned: number
  correctAnswers: number
  recentExerciseTypes: ExerciseType[]
  newWeakAreas: string[]
  newMistakes: string[]
}

/**
 * Inicia uma nova sessão de estudo
 */
export async function startStudySession(profile: UserProfile): Promise<SessionContext> {
  const sessionId = await startSession(profile.id, profile.cefr_level)

  return {
    sessionId,
    profile,
    exercisesCompleted: 0,
    xpEarned: 0,
    correctAnswers: 0,
    recentExerciseTypes: [],
    newWeakAreas: [],
    newMistakes: [],
  }
}

/**
 * Gera o próximo exercício para o aluno
 */
export async function getNextExercise(ctx: SessionContext): Promise<Exercise> {
  return generateExercise(
    ctx.profile,
    ctx.recentExerciseTypes
  )
}

/**
 * Processa a resposta do aluno a um exercício
 * Retorna feedback e atualiza o contexto da sessão
 */
export async function processAnswer(
  ctx: SessionContext,
  exercise: Exercise,
  studentAnswer: string
): Promise<{ feedback: ExerciseFeedback; updatedCtx: SessionContext; showProgress: boolean }> {
  // Avalia a resposta
  const feedback = await evaluateAnswer(exercise, studentAnswer)

  // Loga no banco
  await logExercise(
    ctx.sessionId,
    ctx.profile.id,
    exercise.type,
    exercise.difficulty,
    studentAnswer,
    feedback.is_correct,
    feedback.xp_earned
  )

  // Atualiza contexto
  const updatedCtx: SessionContext = {
    ...ctx,
    exercisesCompleted: ctx.exercisesCompleted + 1,
    xpEarned: ctx.xpEarned + feedback.xp_earned,
    correctAnswers: ctx.correctAnswers + (feedback.is_correct ? 1 : 0),
    recentExerciseTypes: [...ctx.recentExerciseTypes, exercise.type].slice(-5),
    newWeakAreas: feedback.update_profile?.add_to_weak_areas
      ? [...ctx.newWeakAreas, feedback.update_profile.add_to_weak_areas]
      : ctx.newWeakAreas,
    newMistakes: feedback.update_profile?.mistake_logged
      ? [...ctx.newMistakes, feedback.update_profile.mistake_logged]
      : ctx.newMistakes,
  }

  // Mostra progresso a cada 3 exercícios
  const showProgress = updatedCtx.exercisesCompleted % 3 === 0

  return { feedback, updatedCtx, showProgress }
}

/**
 * Gera mensagem de progresso intermediária (a cada 3 exercícios)
 */
export async function getProgressMessage(ctx: SessionContext): Promise<string> {
  const recentCorrect = Math.min(ctx.correctAnswers, 3)
  return generateProgressMessage(ctx.exercisesCompleted, ctx.xpEarned, recentCorrect)
}

/**
 * Finaliza a sessão de estudo — persiste tudo no banco e retorna resumo
 */
export async function finishStudySession(ctx: SessionContext): Promise<{
  summary: string
  leveledUp: boolean
  newLevel: string
  nextFocus: string
  xpEarned: number
}> {
  // Finaliza sessão no banco
  await endSession(
    ctx.sessionId,
    ctx.exercisesCompleted,
    ctx.xpEarned,
    ctx.profile.cefr_level
  )

  // Processa progresso (XP, level-up, streak)
  const { leveledUp, newLevel } = await processSessionEnd(
    ctx.profile.id,
    ctx.profile,
    ctx.xpEarned,
    ctx.newWeakAreas,
    ctx.newMistakes
  )

  // Gera resumo da sessão
  const summary = await generateSessionSummary(
    ctx.exercisesCompleted,
    ctx.xpEarned,
    ctx.correctAnswers,
    ctx.newWeakAreas
  )

  // Atualiza perfil com novo nível para sugestão
  const updatedProfile = { ...ctx.profile, cefr_level: newLevel, weak_areas: ctx.newWeakAreas }
  const nextFocus = suggestNextFocus(updatedProfile)

  return { summary, leveledUp, newLevel, nextFocus, xpEarned: ctx.xpEarned }
}

export { buildSystemPrompt }

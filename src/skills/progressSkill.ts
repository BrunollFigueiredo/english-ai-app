import type { CEFRLevel, UserProfile } from '../types'
import {
  addXP,
  updateUserProfile,
  logMistake,
  updateStreak,
  getRecentSessions,
} from '../lib/supabase'

// Thresholds de XP para cada nível CEFR
export const XP_THRESHOLDS: Record<CEFRLevel, number> = {
  A1: 0,
  A2: 300,
  B1: 800,
  B2: 1800,
  C1: 3500,
  C2: 6000,
}

const CEFR_ORDER: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

/**
 * Verifica se o aluno subiu de nível com base no XP atual
 */
export function checkLevelUp(currentXP: number, currentLevel: CEFRLevel): CEFRLevel {
  let newLevel = currentLevel
  for (const level of CEFR_ORDER) {
    if (currentXP >= XP_THRESHOLDS[level]) {
      newLevel = level
    }
  }
  return newLevel
}

/**
 * Retorna quanto XP falta para o próximo nível
 */
export function xpToNextLevel(currentXP: number, currentLevel: CEFRLevel): number | null {
  const currentIndex = CEFR_ORDER.indexOf(currentLevel)
  if (currentIndex === CEFR_ORDER.length - 1) return null // já é C2
  const nextLevel = CEFR_ORDER[currentIndex + 1]
  return XP_THRESHOLDS[nextLevel] - currentXP
}

/**
 * Retorna o progresso percentual dentro do nível atual (0-100)
 */
export function levelProgress(currentXP: number, currentLevel: CEFRLevel): number {
  const currentIndex = CEFR_ORDER.indexOf(currentLevel)
  if (currentIndex === CEFR_ORDER.length - 1) return 100

  const levelStart = XP_THRESHOLDS[currentLevel]
  const nextLevel = CEFR_ORDER[currentIndex + 1]
  const levelEnd = XP_THRESHOLDS[nextLevel]

  return Math.min(100, Math.round(((currentXP - levelStart) / (levelEnd - levelStart)) * 100))
}

/**
 * Processa o fim de uma sessão: adiciona XP, verifica level-up, atualiza streak
 * Retorna se houve level-up
 */
export async function processSessionEnd(
  userId: string,
  profile: UserProfile,
  xpEarned: number,
  newWeakAreas: string[],
  newMistakes: string[]
): Promise<{ leveledUp: boolean; newLevel: CEFRLevel; newXP: number }> {
  const newXP = profile.xp + xpEarned
  const newLevel = checkLevelUp(newXP, profile.cefr_level)
  const leveledUp = newLevel !== profile.cefr_level

  // Mescla weak areas (sem duplicatas, máx 5)
  const mergedWeakAreas = Array.from(
    new Set([...profile.weak_areas, ...newWeakAreas])
  ).slice(0, 5)

  // Remove das weak areas aquelas que aparecem em strong areas
  const updatedWeakAreas = mergedWeakAreas.filter(
    (area) => !profile.strong_areas.includes(area)
  )

  // Atualiza perfil
  await addXP(userId, xpEarned)
  await updateUserProfile(userId, {
    cefr_level: newLevel,
    weak_areas: updatedWeakAreas,
  })

  // Loga cada tipo de erro
  for (const mistake of newMistakes) {
    await logMistake(userId, mistake)
  }

  // Atualiza streak
  await updateStreak(userId)

  return { leveledUp, newLevel, newXP }
}

/**
 * Calcula estatísticas semanais para o relatório de progresso
 */
export async function getWeeklyStats(userId: string) {
  const sessions = await getRecentSessions(userId, 14)
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

  const weeklySessions = sessions.filter(
    (s) => new Date(s.started_at) >= oneWeekAgo
  )

  const totalXP = weeklySessions.reduce((sum, s) => sum + s.xp_earned, 0)
  const totalExercises = weeklySessions.reduce((sum, s) => sum + s.exercises_completed, 0)
  const activeDaySet = new Set(
    weeklySessions.map((s) => s.started_at.split('T')[0])
  )
  const daysActive = activeDaySet.size

  return {
    sessionsThisWeek: weeklySessions.length,
    xpThisWeek: totalXP,
    exercisesThisWeek: totalExercises,
    daysActiveThisWeek: daysActive,
    activeDays: Array.from(activeDaySet),
  }
}

/**
 * Sugere o foco da próxima sessão baseado no desempenho recente
 */
export function suggestNextFocus(profile: UserProfile): string {
  if (profile.weak_areas.length === 0) {
    return `Continue praticando no nível ${profile.cefr_level} para consolidar seu progresso.`
  }

  const topWeak = profile.weak_areas[0]

  // Verifica erros recorrentes no mistake_log
  const recurringMistake = profile.mistake_log
    .sort((a, b) => b.count - a.count)[0]

  if (recurringMistake && recurringMistake.count >= 3) {
    return `Foco recomendado: ${recurringMistake.type.replace(/_/g, ' ')} — você errou isso ${recurringMistake.count} vezes.`
  }

  return `Foco recomendado para a próxima sessão: ${topWeak}`
}

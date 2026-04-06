import { createClient } from '@supabase/supabase-js'
import type { UserProfile, Session, MistakeEntry } from '../types'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('[supabase] Variáveis VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY não configuradas.')
}

export const supabase = createClient(supabaseUrl ?? '', supabaseAnonKey ?? '')

// --- Auth ---

export async function signUp(email: string, password: string, name: string) {
  const { data, error } = await supabase.auth.signUp({ email, password })
  if (error) throw error

  if (data.user) {
    const { error: insertError } = await supabase.from('user_profiles').insert({
      id: data.user.id,
      name,
      cefr_level: 'A1',
      xp: 0,
      streak_days: 0,
      weak_areas: [],
      strong_areas: [],
      mistake_log: [],
      learning_style: 'mixed',
    })
    if (insertError) {
      console.error('[signUp] Erro ao criar perfil:', insertError.message)
      // Não bloqueia o cadastro — o perfil será criado no primeiro loadProfile
    }
  }
  return data
}

export async function signIn(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw error
  return data
}

export async function signOut() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function getCurrentUser() {
  const { data: { user } } = await supabase.auth.getUser()
  return user
}

// --- Perfil do aluno ---

export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .single()

  if (error) {
    // PGRST116 = "0 rows returned" — perfil não existe ainda, cria um padrão
    if (error.code === 'PGRST116') {
      const { data: authUser } = await supabase.auth.getUser()
      const defaultProfile = {
        id: userId,
        name: authUser.user?.email?.split('@')[0] ?? 'Aluno',
        cefr_level: 'A1',
        xp: 0,
        streak_days: 0,
        last_session_date: null,
        weak_areas: [],
        strong_areas: [],
        mistake_log: [],
        learning_style: 'mixed',
      }
      const { data: created, error: createError } = await supabase
        .from('user_profiles')
        .insert(defaultProfile)
        .select()
        .single()
      if (createError) {
        console.error('[getUserProfile] Não foi possível criar perfil padrão:', createError.message)
        return null
      }
      return created as UserProfile
    }
    console.error('[getUserProfile] Erro ao buscar perfil:', error.message)
    return null
  }
  return data as UserProfile
}

export async function updateUserProfile(userId: string, updates: Partial<UserProfile>) {
  const { error } = await supabase
    .from('user_profiles')
    .update(updates)
    .eq('id', userId)

  if (error) throw error
}

export async function addXP(userId: string, xpToAdd: number) {
  const { data: profile, error: fetchError } = await supabase
    .from('user_profiles')
    .select('xp')
    .eq('id', userId)
    .single()

  if (fetchError) throw fetchError

  const { error } = await supabase
    .from('user_profiles')
    .update({ xp: profile.xp + xpToAdd })
    .eq('id', userId)

  if (error) throw error
}

export async function logMistake(userId: string, mistakeType: string) {
  const { data: profile, error: fetchError } = await supabase
    .from('user_profiles')
    .select('mistake_log')
    .eq('id', userId)
    .single()

  if (fetchError) throw fetchError

  const log: MistakeEntry[] = profile.mistake_log ?? []
  const existing = log.find((e) => e.type === mistakeType)

  if (existing) {
    existing.count += 1
    existing.last_seen = new Date().toISOString()
  } else {
    log.push({ type: mistakeType, count: 1, last_seen: new Date().toISOString() })
  }

  const { error } = await supabase
    .from('user_profiles')
    .update({ mistake_log: log })
    .eq('id', userId)

  if (error) throw error
}

// --- Sessões ---

export async function startSession(userId: string, levelAtStart: string): Promise<string> {
  const { data, error } = await supabase
    .from('sessions')
    .insert({ user_id: userId, level_at_start: levelAtStart })
    .select('id')
    .single()

  if (error) throw error
  return data.id
}

export async function endSession(
  sessionId: string,
  exercisesCompleted: number,
  xpEarned: number,
  levelAtEnd: string
) {
  const { error } = await supabase
    .from('sessions')
    .update({
      ended_at: new Date().toISOString(),
      exercises_completed: exercisesCompleted,
      xp_earned: xpEarned,
      level_at_end: levelAtEnd,
    })
    .eq('id', sessionId)

  if (error) throw error
}

export async function getRecentSessions(userId: string, limit = 5): Promise<Session[]> {
  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return data ?? []
}

// --- Logs de exercícios ---

export async function logExercise(
  sessionId: string,
  userId: string,
  exerciseType: string,
  difficulty: string,
  userAnswer: string,
  isCorrect: boolean,
  xpEarned: number
) {
  const { error } = await supabase.from('exercise_logs').insert({
    session_id: sessionId,
    user_id: userId,
    exercise_type: exerciseType,
    difficulty,
    user_answer: userAnswer,
    is_correct: isCorrect,
    xp_earned: xpEarned,
  })

  if (error) throw error
}

// --- Streak ---

export async function updateStreak(userId: string) {
  const { data: profile, error: fetchError } = await supabase
    .from('user_profiles')
    .select('streak_days, last_session_date')
    .eq('id', userId)
    .single()

  if (fetchError) throw fetchError

  const today = new Date().toISOString().split('T')[0]
  const last = profile.last_session_date

  let newStreak = profile.streak_days

  if (last === today) return // já jogou hoje

  const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0]
  if (last === yesterday) {
    newStreak += 1
  } else {
    newStreak = 1 // quebrou o streak
  }

  const { error } = await supabase
    .from('user_profiles')
    .update({ streak_days: newStreak, last_session_date: today })
    .eq('id', userId)

  if (error) throw error
}

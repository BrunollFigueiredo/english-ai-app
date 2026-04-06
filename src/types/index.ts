// Níveis CEFR
export type CEFRLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

// Tipos de exercício
export type ExerciseType =
  | 'fill_in_the_blank'
  | 'multiple_choice'
  | 'sentence_correction'
  | 'free_writing'
  | 'dialogue_simulation'
  | 'vocabulary_in_context'
  | 'pronunciation_guide'

// Perfil do aluno (espelha a tabela user_profiles)
export interface UserProfile {
  id: string
  name: string | null
  cefr_level: CEFRLevel
  xp: number
  streak_days: number
  last_session_date: string | null
  weak_areas: string[]
  strong_areas: string[]
  mistake_log: MistakeEntry[]
  learning_style: 'visual' | 'auditory' | 'reading' | 'mixed'
  created_at: string
}

export interface MistakeEntry {
  type: string
  count: number
  last_seen: string
}

// Sessão de estudo
export interface Session {
  id: string
  user_id: string
  started_at: string
  ended_at: string | null
  exercises_completed: number
  xp_earned: number
  level_at_start: CEFRLevel
  level_at_end: CEFRLevel | null
}

// Exercício gerado pela IA
export interface Exercise {
  type: ExerciseType
  instruction: string
  content: string
  answer: string
  explanation: string
  hint?: string
  xp_reward: number
  difficulty: CEFRLevel
  options?: string[] // para multiple_choice
}

// Resultado de avaliação inicial
export interface AssessmentResult {
  level: CEFRLevel
  strong_areas: string[]
  weak_areas: string[]
  confidence_score: number
}

// Feedback de resposta
export interface ExerciseFeedback {
  is_correct: boolean
  partial_credit: boolean
  xp_earned: number
  feedback: string
  correct_answer: string
  new_example?: string
  update_profile?: {
    add_to_weak_areas?: string
    mistake_logged?: string
  }
}

// Mensagem de chat entre aluno e professor
export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  exercise?: Exercise
  feedback?: ExerciseFeedback
}

// Estado da sessão atual
export interface SessionState {
  sessionId: string | null
  messages: ChatMessage[]
  currentExercise: Exercise | null
  exercisesCompleted: number
  xpEarnedThisSession: number
  isLoading: boolean
}

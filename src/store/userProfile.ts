import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { UserProfile, SessionState, Exercise, ChatMessage } from '../types'
import { getUserProfile, updateUserProfile } from '../lib/supabase'
import { supabase } from '../lib/supabase'

interface UserProfileStore {
  // Auth
  userId: string | null
  isAuthenticated: boolean
  isLoadingAuth: boolean

  // Perfil
  profile: UserProfile | null
  isLoadingProfile: boolean

  // Sessão atual
  session: SessionState

  // Actions — Auth
  initAuth: () => Promise<void>
  setUserId: (id: string | null) => void

  // Actions — Perfil
  loadProfile: (userId: string) => Promise<void>
  refreshProfile: () => Promise<void>
  setProfile: (profile: UserProfile) => void

  // Actions — Sessão
  addMessage: (message: ChatMessage) => void
  setCurrentExercise: (exercise: Exercise | null) => void
  incrementXP: (amount: number) => void
  incrementExercises: () => void
  setSessionLoading: (loading: boolean) => void
  setSessionId: (id: string | null) => void
  resetSession: () => void
}

const initialSession: SessionState = {
  sessionId: null,
  messages: [],
  currentExercise: null,
  exercisesCompleted: 0,
  xpEarnedThisSession: 0,
  isLoading: false,
}

// Flag de módulo — garante que initAuth só roda UMA vez por sessão de app
let authInitialized = false

export const useUserProfileStore = create<UserProfileStore>()(
  persist(
    (set, get) => ({
      // Estado inicial
      userId: null,
      isAuthenticated: false,
      isLoadingAuth: true,
      profile: null,
      isLoadingProfile: false,
      session: initialSession,

      initAuth: async () => {
        // Impede inicialização dupla
        if (authInitialized) {
          set({ isLoadingAuth: false })
          return
        }
        authInitialized = true
        set({ isLoadingAuth: true })

        try {
          const { data: { session } } = await supabase.auth.getSession()

          if (session?.user) {
            set({ userId: session.user.id, isAuthenticated: true })
            await get().loadProfile(session.user.id)
          }
        } catch (err) {
          console.error('[initAuth] Erro ao obter sessão:', err)
        } finally {
          set({ isLoadingAuth: false })
        }

        // Registra listener de mudança de auth UMA única vez, após a init
        supabase.auth.onAuthStateChange(async (event, session) => {
          if (event === 'SIGNED_IN' && session?.user) {
            set({ userId: session.user.id, isAuthenticated: true })
            // Só carrega se não há perfil ainda (evita duplicação com Auth.tsx)
            if (!get().profile) {
              await get().loadProfile(session.user.id)
            }
          } else if (event === 'SIGNED_OUT') {
            set({
              userId: null,
              isAuthenticated: false,
              profile: null,
              session: initialSession,
            })
          }
        })
      },

      setUserId: (id) => set({ userId: id, isAuthenticated: !!id }),

      loadProfile: async (userId) => {
        // Guard: impede chamadas concorrentes
        if (get().isLoadingProfile) {
          console.log('[loadProfile] Já carregando — ignorando chamada duplicada')
          return
        }
        set({ isLoadingProfile: true })

        const TIMEOUT_MS = 10000
        try {
          const profile = await Promise.race([
            getUserProfile(userId),
            new Promise<null>((resolve) =>
              setTimeout(() => {
                console.warn('[loadProfile] Timeout após 10s — Supabase não respondeu')
                resolve(null)
              }, TIMEOUT_MS)
            ),
          ])
          set({ profile, isLoadingProfile: false })
        } catch (err) {
          console.error('[loadProfile] Erro ao carregar perfil:', err)
          set({ isLoadingProfile: false })
        }
      },

      refreshProfile: async () => {
        const { userId } = get()
        if (!userId) return
        // Reseta o guard para permitir reload explícito
        set({ isLoadingProfile: false })
        await get().loadProfile(userId)
      },

      setProfile: (profile) => set({ profile }),

      updateProfileField: async (updates: Partial<UserProfile>) => {
        const { userId, profile } = get()
        if (!userId || !profile) return
        set({ profile: { ...profile, ...updates } })
        await updateUserProfile(userId, updates)
      },

      // Sessão
      addMessage: (message) =>
        set((state) => ({
          session: {
            ...state.session,
            messages: [...state.session.messages, message],
          },
        })),

      setCurrentExercise: (exercise) =>
        set((state) => ({
          session: { ...state.session, currentExercise: exercise },
        })),

      incrementXP: (amount) =>
        set((state) => ({
          session: {
            ...state.session,
            xpEarnedThisSession: state.session.xpEarnedThisSession + amount,
          },
        })),

      incrementExercises: () =>
        set((state) => ({
          session: {
            ...state.session,
            exercisesCompleted: state.session.exercisesCompleted + 1,
          },
        })),

      setSessionLoading: (loading) =>
        set((state) => ({
          session: { ...state.session, isLoading: loading },
        })),

      setSessionId: (id) =>
        set((state) => ({
          session: { ...state.session, sessionId: id },
        })),

      resetSession: () => set({ session: initialSession }),
    }),
    {
      name: 'english-ai-user',
      partialize: (state) => ({
        userId: state.userId,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
)

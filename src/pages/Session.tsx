import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUserProfileStore } from '../store/userProfile'
import ExerciseCard from '../components/Exercise'
import { XPGainBadge } from '../components/LevelBadge'
import type { Exercise, ExerciseFeedback } from '../types'
import {
  startStudySession,
  getNextExercise,
  processAnswer,
  getProgressMessage,
  finishStudySession,
  type SessionContext,
} from '../agents/teacherAgent'

const MAX_EXERCISES = 7

export default function Session() {
  const navigate = useNavigate()
  const { profile, refreshProfile, resetSession } = useUserProfileStore()

  const [ctx, setCtx] = useState<SessionContext | null>(null)
  const [exercise, setExercise] = useState<Exercise | null>(null)
  const [feedback, setFeedback] = useState<ExerciseFeedback | null>(null)
  const [progressMsg, setProgressMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [phase, setPhase] = useState<'loading' | 'exercise' | 'progress' | 'summary'>('loading')
  const [exerciseIndex, setExerciseIndex] = useState(0)
  const [summary, setSummary] = useState<{
    text: string; leveledUp: boolean; newLevel: string; nextFocus: string; xpEarned: number
  } | null>(null)

  useEffect(() => {
    if (!profile) return
    async function init() {
      const context = await startStudySession(profile!)
      const firstExercise = await getNextExercise(context)
      setCtx(context)
      setExercise(firstExercise)
      setPhase('exercise')
      setLoading(false)
    }
    init()
  }, [profile])

  async function handleAnswer(answer: string) {
    if (!ctx || !exercise) return
    setLoading(true)
    setFeedback(null)

    const { feedback: fb, updatedCtx, showProgress } = await processAnswer(ctx, exercise, answer)
    setCtx(updatedCtx)
    setFeedback(fb)

    if (showProgress && updatedCtx.exercisesCompleted < MAX_EXERCISES) {
      const msg = await getProgressMessage(updatedCtx)
      setProgressMsg(msg)
      setPhase('progress')
    }

    setLoading(false)
  }

  async function loadNextExercise() {
    if (!ctx) return
    setLoading(true)
    setFeedback(null)
    setProgressMsg(null)

    if (ctx.exercisesCompleted >= MAX_EXERCISES) {
      setPhase('loading')
      const result = await finishStudySession(ctx)
      await refreshProfile()
      resetSession()
      setSummary({
        text: result.summary,
        leveledUp: result.leveledUp,
        newLevel: result.newLevel,
        nextFocus: result.nextFocus,
        xpEarned: result.xpEarned,
      })
      setPhase('summary')
    } else {
      const next = await getNextExercise(ctx)
      setExercise(next)
      setExerciseIndex((i) => i + 1)
      setPhase('exercise')
    }
    setLoading(false)
  }

  // ── Tela de carregamento ────────────────────────────────────────────────────
  if (phase === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-blue-500 flex items-center justify-center mx-auto mb-4 animate-pulse">
            <span className="text-white text-2xl">🎓</span>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Preparando seus exercícios...</p>
        </div>
      </div>
    )
  }

  // ── Tela de resumo final ────────────────────────────────────────────────────
  if (phase === 'summary' && summary) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <div className="w-full max-w-md">
          <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800 p-8 text-center space-y-5">
            {summary.leveledUp ? (
              <>
                <div className="text-6xl animate-bounce">🎉</div>
                <div>
                  <h2 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">Você subiu de nível!</h2>
                  <p className="text-slate-500 mt-1">Agora você é nível <strong className="text-slate-700 dark:text-slate-200">{summary.newLevel}</strong></p>
                </div>
              </>
            ) : (
              <>
                <div className="text-6xl">✅</div>
                <h2 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Sessão concluída!</h2>
              </>
            )}

            <div className="flex justify-center">
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-2xl px-6 py-3">
                <p className="text-3xl font-bold text-yellow-600 dark:text-yellow-400">+{summary.xpEarned}</p>
                <p className="text-xs text-yellow-500 dark:text-yellow-500 font-medium">XP ganhos</p>
              </div>
            </div>

            <p className="text-slate-600 dark:text-slate-300 text-sm leading-relaxed bg-slate-50 dark:bg-slate-800 rounded-xl p-4 text-left">
              {summary.text}
            </p>

            <div className="bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 text-left">
              <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mb-1">Próxima sessão</p>
              <p className="text-sm text-slate-700 dark:text-slate-300">{summary.nextFocus}</p>
            </div>

            <button
              onClick={() => navigate('/dashboard')}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-bold rounded-2xl transition-all shadow-lg shadow-emerald-200 dark:shadow-emerald-900/40 active:scale-[0.98]"
            >
              Voltar ao Dashboard
            </button>
          </div>
        </div>
      </div>
    )
  }

  const completed = ctx?.exercisesCompleted ?? 0

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col">
      {/* Header */}
      <header className="bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 px-4 py-3 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto">
          <div className="flex items-center justify-between mb-2.5">
            <button
              onClick={() => navigate('/dashboard')}
              className="text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 flex items-center gap-1.5 transition-colors px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              ← Sair
            </button>
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-900/20 px-2.5 py-1 rounded-full">
                ⚡ {ctx?.xpEarned ?? 0} XP
              </span>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {completed}/{MAX_EXERCISES}
              </span>
            </div>
          </div>

          {/* Progress bar */}
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-slate-100 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
              <div
                className="h-2 bg-gradient-to-r from-emerald-400 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: `${(completed / MAX_EXERCISES) * 100}%` }}
              />
            </div>
            <div className="flex gap-1">
              {Array.from({ length: MAX_EXERCISES }).map((_, i) => (
                <div
                  key={i}
                  className={`w-1.5 h-1.5 rounded-full transition-all ${
                    i < completed
                      ? 'bg-emerald-500'
                      : i === completed
                      ? 'bg-emerald-300 animate-pulse'
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-5 space-y-4">
        {/* Mensagem de progresso */}
        {phase === 'progress' && progressMsg && (
          <div className="bg-gradient-to-r from-emerald-50 to-blue-50 dark:from-emerald-900/20 dark:to-blue-900/20 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-5">
            <div className="flex items-start gap-3">
              <span className="text-2xl">🎯</span>
              <div className="flex-1">
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {progressMsg}
                </p>
                <button
                  onClick={loadNextExercise}
                  className="mt-3 text-sm font-semibold text-emerald-600 dark:text-emerald-400 hover:underline flex items-center gap-1"
                >
                  Continuar <span>→</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Exercício */}
        {phase === 'exercise' && exercise && (
          <ExerciseCard
            key={exerciseIndex}
            exercise={exercise}
            onSubmit={handleAnswer}
            feedback={feedback}
            loading={loading}
          />
        )}

        {/* Botão próximo */}
        {feedback && phase === 'exercise' && !loading && (
          <button
            onClick={loadNextExercise}
            className="w-full py-3.5 bg-slate-800 dark:bg-slate-100 hover:bg-slate-700 dark:hover:bg-white text-white dark:text-slate-900 font-bold rounded-2xl transition-all active:scale-[0.98] shadow-sm"
          >
            {completed >= MAX_EXERCISES ? 'Ver resumo da sessão 🏁' : 'Próximo exercício →'}
          </button>
        )}
      </main>
    </div>
  )
}

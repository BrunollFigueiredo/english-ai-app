import { useState } from 'react'
import type { Exercise as ExerciseType, ExerciseFeedback } from '../types'
import { XPGainBadge } from './LevelBadge'

interface ExerciseProps {
  exercise: ExerciseType
  onSubmit: (answer: string) => Promise<void>
  feedback?: ExerciseFeedback | null
  loading?: boolean
}

// Tema visual por tipo de exercício
const TYPE_THEME: Record<string, {
  label: string; icon: string; accent: string; lightBg: string;
  darkBg: string; border: string; darkBorder: string
}> = {
  fill_in_the_blank: {
    label: 'Preencha a lacuna', icon: '✏️',
    accent: 'text-blue-600 dark:text-blue-400',
    lightBg: 'bg-blue-50', darkBg: 'dark:bg-blue-900/20',
    border: 'border-blue-200', darkBorder: 'dark:border-blue-800',
  },
  multiple_choice: {
    label: 'Múltipla escolha', icon: '🔘',
    accent: 'text-purple-600 dark:text-purple-400',
    lightBg: 'bg-purple-50', darkBg: 'dark:bg-purple-900/20',
    border: 'border-purple-200', darkBorder: 'dark:border-purple-800',
  },
  sentence_correction: {
    label: 'Corrija a frase', icon: '🔧',
    accent: 'text-orange-600 dark:text-orange-400',
    lightBg: 'bg-orange-50', darkBg: 'dark:bg-orange-900/20',
    border: 'border-orange-200', darkBorder: 'dark:border-orange-800',
  },
  free_writing: {
    label: 'Escrita livre', icon: '📝',
    accent: 'text-emerald-600 dark:text-emerald-400',
    lightBg: 'bg-emerald-50', darkBg: 'dark:bg-emerald-900/20',
    border: 'border-emerald-200', darkBorder: 'dark:border-emerald-800',
  },
  dialogue_simulation: {
    label: 'Diálogo', icon: '💬',
    accent: 'text-teal-600 dark:text-teal-400',
    lightBg: 'bg-teal-50', darkBg: 'dark:bg-teal-900/20',
    border: 'border-teal-200', darkBorder: 'dark:border-teal-800',
  },
  vocabulary_in_context: {
    label: 'Vocabulário', icon: '📖',
    accent: 'text-indigo-600 dark:text-indigo-400',
    lightBg: 'bg-indigo-50', darkBg: 'dark:bg-indigo-900/20',
    border: 'border-indigo-200', darkBorder: 'dark:border-indigo-800',
  },
  pronunciation_guide: {
    label: 'Pronúncia', icon: '🔊',
    accent: 'text-pink-600 dark:text-pink-400',
    lightBg: 'bg-pink-50', darkBg: 'dark:bg-pink-900/20',
    border: 'border-pink-200', darkBorder: 'dark:border-pink-800',
  },
}

const FALLBACK_THEME = TYPE_THEME.fill_in_the_blank

export default function Exercise({ exercise, onSubmit, feedback, loading }: ExerciseProps) {
  const [answer, setAnswer] = useState('')
  const [selectedOption, setSelectedOption] = useState<string | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [submitted, setSubmitted] = useState(false)

  const isMultipleChoice = exercise.type === 'multiple_choice' && exercise.options
  const theme = TYPE_THEME[exercise.type] ?? FALLBACK_THEME

  async function handleSubmit() {
    const finalAnswer = isMultipleChoice ? selectedOption! : answer
    if (!finalAnswer.trim()) return
    setSubmitted(true)
    await onSubmit(finalAnswer)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey && !isMultipleChoice) {
      e.preventDefault()
      handleSubmit()
    }
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
      {/* Header do exercício */}
      <div className={`px-5 py-3 ${theme.lightBg} ${theme.darkBg} border-b ${theme.border} ${theme.darkBorder}`}>
        <div className="flex items-center justify-between">
          <div className={`flex items-center gap-2 text-sm font-semibold ${theme.accent}`}>
            <span className="text-base">{theme.icon}</span>
            <span>{theme.label}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs text-slate-400 dark:text-slate-500 bg-white/70 dark:bg-slate-800/70 px-2 py-0.5 rounded-full">
              {exercise.difficulty}
            </span>
            <span className={`text-xs font-bold ${theme.accent} bg-white/70 dark:bg-slate-800/70 px-2 py-0.5 rounded-full`}>
              +{exercise.xp_reward} XP
            </span>
          </div>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Instrução (em PT-BR) */}
        <p className="text-slate-700 dark:text-slate-200 font-medium text-sm leading-relaxed">
          {exercise.instruction}
        </p>

        {/* Conteúdo do exercício (inglês) */}
        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
          <p className="text-slate-800 dark:text-slate-100 text-base leading-relaxed font-mono">
            {exercise.content}
          </p>
        </div>

        {/* Input / Opções */}
        {!submitted && (
          <>
            {isMultipleChoice ? (
              <div className="space-y-2">
                {exercise.options!.map((option, i) => {
                  const isSelected = selectedOption === option
                  return (
                    <button
                      key={i}
                      onClick={() => setSelectedOption(option)}
                      className={`w-full text-left px-4 py-3 rounded-xl border-2 transition-all text-sm flex items-center gap-3 ${
                        isSelected
                          ? `border-current ${theme.accent} ${theme.lightBg} ${theme.darkBg}`
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800/30'
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center text-xs font-bold transition-all ${
                        isSelected
                          ? 'border-current bg-current'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}>
                        {isSelected && <span className="text-white text-xs">✓</span>}
                      </span>
                      <span>{option}</span>
                    </button>
                  )
                })}
              </div>
            ) : (
              <textarea
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={exercise.type === 'pronunciation_guide' ? 'Escreva o que entendeu ou reproduza o som...' : 'Digite sua resposta em inglês...'}
                rows={exercise.type === 'free_writing' || exercise.type === 'dialogue_simulation' ? 3 : 2}
                className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent resize-none transition text-sm"
              />
            )}

            {/* Dica */}
            {exercise.hint && !showHint && (
              <button
                onClick={() => setShowHint(true)}
                className="text-sm text-blue-500 hover:text-blue-600 dark:text-blue-400 flex items-center gap-1.5 transition-colors"
              >
                <span>💡</span> Ver dica
              </button>
            )}
            {exercise.hint && showHint && (
              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-sm px-4 py-3 rounded-xl flex items-start gap-2">
                <span className="flex-shrink-0">💡</span>
                <span>{exercise.hint}</span>
              </div>
            )}

            <button
              onClick={handleSubmit}
              disabled={loading || (isMultipleChoice ? !selectedOption : !answer.trim())}
              className="w-full py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-all shadow-md shadow-emerald-200/50 dark:shadow-emerald-900/30 active:scale-[0.98] text-sm"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Avaliando...
                </span>
              ) : 'Confirmar resposta'}
            </button>
          </>
        )}

        {/* Feedback */}
        {feedback && submitted && (
          <FeedbackCard feedback={feedback} />
        )}
      </div>
    </div>
  )
}

function FeedbackCard({ feedback }: { feedback: ExerciseFeedback }) {
  const isCorrect = feedback.is_correct
  const isPartial = !isCorrect && feedback.partial_credit

  return (
    <div className={`rounded-2xl border-2 overflow-hidden ${
      isCorrect
        ? 'border-emerald-300 dark:border-emerald-700'
        : isPartial
        ? 'border-yellow-300 dark:border-yellow-700'
        : 'border-red-300 dark:border-red-800'
    }`}>
      {/* Status bar */}
      <div className={`px-4 py-3 flex items-center justify-between ${
        isCorrect
          ? 'bg-emerald-50 dark:bg-emerald-900/30'
          : isPartial
          ? 'bg-yellow-50 dark:bg-yellow-900/20'
          : 'bg-red-50 dark:bg-red-900/20'
      }`}>
        <div className="flex items-center gap-2">
          <span className="text-xl">
            {isCorrect ? '✅' : isPartial ? '🟡' : '❌'}
          </span>
          <span className={`font-bold text-sm ${
            isCorrect ? 'text-emerald-700 dark:text-emerald-300'
            : isPartial ? 'text-yellow-700 dark:text-yellow-300'
            : 'text-red-700 dark:text-red-400'
          }`}>
            {isCorrect ? 'Correto!' : isPartial ? 'Quase lá!' : 'Não foi dessa vez'}
          </span>
        </div>
        <XPGainBadge amount={feedback.xp_earned} />
      </div>

      <div className="p-4 space-y-3">
        {/* Explicação do professor */}
        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {feedback.feedback}
        </p>

        {/* Resposta correta em destaque */}
        {!isCorrect && (
          <div className="bg-slate-50 dark:bg-slate-800 rounded-xl px-4 py-3 border border-slate-100 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-1 font-medium">Resposta correta</p>
            <p className="text-sm font-mono font-semibold text-slate-800 dark:text-slate-100">
              {feedback.correct_answer}
            </p>
          </div>
        )}

        {/* Exemplo adicional */}
        {feedback.new_example && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl px-4 py-3">
            <p className="text-xs text-blue-500 dark:text-blue-400 mb-1 font-medium">Outro exemplo</p>
            <p className="text-sm font-mono text-blue-700 dark:text-blue-300 italic">
              "{feedback.new_example}"
            </p>
          </div>
        )}
      </div>
    </div>
  )
}

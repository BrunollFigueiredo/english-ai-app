import type { CEFRLevel } from '../types'
import { levelProgress, xpToNextLevel, XP_THRESHOLDS } from '../skills/progressSkill'

interface LevelBadgeProps {
  level: CEFRLevel
  xp: number
  showProgress?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const LEVEL_COLORS: Record<CEFRLevel, { bg: string; text: string; border: string }> = {
  A1: { bg: 'bg-slate-100 dark:bg-slate-700', text: 'text-slate-600 dark:text-slate-300', border: 'border-slate-300' },
  A2: { bg: 'bg-blue-100 dark:bg-blue-900/40', text: 'text-blue-600 dark:text-blue-300', border: 'border-blue-300' },
  B1: { bg: 'bg-emerald-100 dark:bg-emerald-900/40', text: 'text-emerald-600 dark:text-emerald-300', border: 'border-emerald-300' },
  B2: { bg: 'bg-teal-100 dark:bg-teal-900/40', text: 'text-teal-600 dark:text-teal-300', border: 'border-teal-300' },
  C1: { bg: 'bg-purple-100 dark:bg-purple-900/40', text: 'text-purple-600 dark:text-purple-300', border: 'border-purple-300' },
  C2: { bg: 'bg-amber-100 dark:bg-amber-900/40', text: 'text-amber-600 dark:text-amber-300', border: 'border-amber-300' },
}

const LEVEL_EMOJI: Record<CEFRLevel, string> = {
  A1: '🌱', A2: '🌿', B1: '⭐', B2: '🌟', C1: '💎', C2: '👑',
}

const SIZE_CLASSES = {
  sm: { badge: 'px-2 py-0.5 text-xs', emoji: 'text-sm' },
  md: { badge: 'px-3 py-1 text-sm', emoji: 'text-base' },
  lg: { badge: 'px-4 py-2 text-base', emoji: 'text-lg' },
}

export default function LevelBadge({ level, xp, showProgress = false, size = 'md' }: LevelBadgeProps) {
  const colors = LEVEL_COLORS[level]
  const sizes = SIZE_CLASSES[size]
  const progress = levelProgress(xp, level)
  const remaining = xpToNextLevel(xp, level)

  return (
    <div className="inline-flex flex-col gap-1">
      <div className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${colors.bg} ${colors.text} ${colors.border} ${sizes.badge}`}>
        <span className={sizes.emoji}>{LEVEL_EMOJI[level]}</span>
        <span>Nível {level}</span>
      </div>

      {showProgress && (
        <div className="w-full">
          <div className="flex justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
            <span>{xp.toLocaleString()} XP</span>
            {remaining !== null ? (
              <span>faltam {remaining} XP</span>
            ) : (
              <span>Nível máximo!</span>
            )}
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-600 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all duration-700 ${
                level === 'C2' ? 'bg-amber-400' :
                level === 'C1' ? 'bg-purple-500' :
                level === 'B2' ? 'bg-teal-500' :
                level === 'B1' ? 'bg-emerald-500' :
                level === 'A2' ? 'bg-blue-500' : 'bg-slate-400'
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
            {progress}% até {(() => {
              const CEFR_ORDER: CEFRLevel[] = ['A1','A2','B1','B2','C1','C2']
              const idx = CEFR_ORDER.indexOf(level)
              return idx < CEFR_ORDER.length - 1 ? CEFR_ORDER[idx + 1] : 'C2'
            })()}
          </p>
        </div>
      )}
    </div>
  )
}

// Componente auxiliar: badge de XP ganho (para animações)
export function XPGainBadge({ amount }: { amount: number }) {
  return (
    <span className="inline-flex items-center gap-1 bg-yellow-100 dark:bg-yellow-900/40 text-yellow-600 dark:text-yellow-300 px-2 py-0.5 rounded-full text-xs font-bold">
      +{amount} XP ⚡
    </span>
  )
}

// Componente: threshold de XP para referência
export function XPThresholdInfo({ level }: { level: CEFRLevel }) {
  return (
    <span className="text-xs text-slate-400">
      (requer {XP_THRESHOLDS[level].toLocaleString()} XP)
    </span>
  )
}

import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useUserProfileStore } from '../store/userProfile'
import { signOut } from '../lib/supabase'
import {
  suggestNextFocus,
  getWeeklyStats,
  levelProgress,
  xpToNextLevel,
  XP_THRESHOLDS,
} from '../skills/progressSkill'
import type { CEFRLevel, UserProfile } from '../types'

const CEFR_ORDER: CEFRLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']

const LEVEL_META: Record<CEFRLevel, {
  emoji: string; name: string; textColor: string; bgColor: string;
  ringColor: string; barColor: string; glowColor: string
}> = {
  A1: { emoji: '🌱', name: 'Iniciante', textColor: 'text-slate-600 dark:text-slate-300', bgColor: 'bg-slate-100 dark:bg-slate-700', ringColor: 'ring-slate-400', barColor: 'bg-slate-400', glowColor: 'shadow-slate-200' },
  A2: { emoji: '🌿', name: 'Básico', textColor: 'text-blue-600 dark:text-blue-300', bgColor: 'bg-blue-50 dark:bg-blue-900/30', ringColor: 'ring-blue-400', barColor: 'bg-blue-500', glowColor: 'shadow-blue-200' },
  B1: { emoji: '⭐', name: 'Intermediário', textColor: 'text-emerald-600 dark:text-emerald-300', bgColor: 'bg-emerald-50 dark:bg-emerald-900/30', ringColor: 'ring-emerald-400', barColor: 'bg-emerald-500', glowColor: 'shadow-emerald-200' },
  B2: { emoji: '🌟', name: 'Inter. Avançado', textColor: 'text-teal-600 dark:text-teal-300', bgColor: 'bg-teal-50 dark:bg-teal-900/30', ringColor: 'ring-teal-400', barColor: 'bg-teal-500', glowColor: 'shadow-teal-200' },
  C1: { emoji: '💎', name: 'Avançado', textColor: 'text-purple-600 dark:text-purple-300', bgColor: 'bg-purple-50 dark:bg-purple-900/30', ringColor: 'ring-purple-400', barColor: 'bg-purple-500', glowColor: 'shadow-purple-200' },
  C2: { emoji: '👑', name: 'Proficiente', textColor: 'text-amber-600 dark:text-amber-300', bgColor: 'bg-amber-50 dark:bg-amber-900/30', ringColor: 'ring-amber-400', barColor: 'bg-amber-500', glowColor: 'shadow-amber-200' },
}

interface WeeklyStats {
  sessionsThisWeek: number
  xpThisWeek: number
  exercisesThisWeek: number
  daysActiveThisWeek: number
  activeDays: string[]
}

export default function Dashboard() {
  const navigate = useNavigate()
  const { profile, isLoadingProfile, refreshProfile, setUserId } = useUserProfileStore()
  const [stats, setStats] = useState<WeeklyStats | null>(null)

  useEffect(() => {
    if (profile?.id) {
      getWeeklyStats(profile.id).then(setStats).catch(() => {})
    }
  }, [profile?.id])

  if (isLoadingProfile) return <LoadingScreen />

  if (!profile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4">
        <div className="text-center max-w-sm">
          <div className="text-4xl mb-3">⚠️</div>
          <p className="text-slate-700 dark:text-slate-200 font-medium mb-2">Não conseguimos carregar seu perfil</p>
          <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">
            Verifique se as tabelas foram criadas no Supabase e se as chaves no .env.local estão corretas.
          </p>
          <button onClick={() => refreshProfile()} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-medium mr-2">
            Tentar novamente
          </button>
          <button onClick={() => { setUserId(null); navigate('/') }} className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded-xl text-sm font-medium">
            Sair
          </button>
        </div>
      </div>
    )
  }

  async function handleSignOut() {
    await signOut()
    setUserId(null)
    navigate('/')
  }

  const meta = LEVEL_META[profile.cefr_level]
  const progress = levelProgress(profile.xp, profile.cefr_level)
  const remaining = xpToNextLevel(profile.xp, profile.cefr_level)
  const nextFocus = suggestNextFocus(profile)
  const greeting = getGreeting(profile.name ?? 'aluno')
  const initials = getInitials(profile.name ?? '?')

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 px-4 py-3">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-emerald-400 to-blue-500 flex items-center justify-center">
              <span className="text-white text-sm font-bold">E</span>
            </div>
            <span className="font-bold text-slate-800 dark:text-slate-100 text-base">EnglishAI</span>
          </div>
          <span className="text-sm text-slate-500 dark:text-slate-400 hidden sm:block">{greeting}</span>
          <button
            onClick={handleSignOut}
            className="text-sm text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors px-3 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Sair
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-5">

        {/* Profile Hero */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-5">
            <div className="flex items-start gap-4">
              {/* Avatar */}
              <div className={`w-14 h-14 rounded-2xl ${meta.bgColor} ring-2 ${meta.ringColor} flex items-center justify-center flex-shrink-0`}>
                <span className={`text-xl font-bold ${meta.textColor}`}>{initials}</span>
              </div>

              {/* Info */}
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h1 className="text-lg font-bold text-slate-800 dark:text-slate-100 truncate">
                      {profile.name ?? 'Aluno'}
                    </h1>
                    <div className={`inline-flex items-center gap-1.5 ${meta.bgColor} ${meta.textColor} rounded-full px-3 py-0.5 text-sm font-semibold mt-0.5`}>
                      <span>{meta.emoji}</span>
                      <span>Nível {profile.cefr_level}</span>
                      <span className="opacity-60">·</span>
                      <span className="font-normal opacity-80">{meta.name}</span>
                    </div>
                  </div>
                  {/* Streak */}
                  <div className="flex flex-col items-center bg-orange-50 dark:bg-orange-900/20 rounded-xl px-3 py-2 flex-shrink-0">
                    <span className="text-2xl leading-none">🔥</span>
                    <span className="text-xl font-bold text-orange-500 leading-tight">{profile.streak_days}</span>
                    <span className="text-xs text-orange-400 leading-none">dias</span>
                  </div>
                </div>

                {/* XP Bar */}
                <div className="mt-4">
                  <div className="flex justify-between items-center mb-1.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {profile.xp.toLocaleString('pt-BR')} XP
                    </span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {remaining !== null
                        ? `faltam ${remaining.toLocaleString('pt-BR')} XP para ${CEFR_ORDER[CEFR_ORDER.indexOf(profile.cefr_level) + 1]}`
                        : '🏆 Nível máximo!'}
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                    <div
                      className={`h-2.5 rounded-full ${meta.barColor} transition-all duration-1000`}
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">{progress}% do nível atual</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CTA — Iniciar Sessão */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-600 to-blue-600 p-5 shadow-lg shadow-emerald-200/50 dark:shadow-emerald-900/30">
          {/* Background decoration */}
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-1/2 translate-x-1/2" />
          <div className="absolute bottom-0 left-16 w-20 h-20 bg-white/5 rounded-full translate-y-1/2" />

          <div className="relative">
            <div className="flex items-start justify-between mb-3">
              <div>
                <p className="text-emerald-100 text-xs font-medium uppercase tracking-wider mb-1">Foco de hoje</p>
                <p className="text-white font-semibold leading-snug max-w-xs">{nextFocus}</p>
              </div>
              <span className="text-3xl">🎯</span>
            </div>
            <button
              onClick={() => navigate('/session')}
              className="w-full py-3 bg-white text-emerald-600 font-bold rounded-xl hover:bg-emerald-50 transition-all active:scale-[0.98] shadow-md text-sm"
            >
              Iniciar sessão de hoje 🚀
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard icon="⚡" label="XP Total" value={profile.xp.toLocaleString('pt-BR')} accent="yellow" />
          <StatCard icon="🔥" label="Sequência" value={`${profile.streak_days}d`} accent="orange" />
          <StatCard
            icon="📚"
            label="Exercícios"
            value={stats ? stats.exercisesThisWeek.toString() : '—'}
            sub="esta semana"
            accent="blue"
          />
          <StatCard
            icon="📅"
            label="Dias ativos"
            value={stats ? `${stats.daysActiveThisWeek}/7` : '—'}
            sub="esta semana"
            accent="green"
          />
        </div>

        {/* Two column: CEFR Journey + Weekly Activity */}
        <div className="grid md:grid-cols-2 gap-4">
          {/* CEFR Journey */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">
              Sua jornada
            </h3>
            <CEFRJourney currentLevel={profile.cefr_level} />
          </div>

          {/* Weekly Activity */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-4">
              Atividade semanal
            </h3>
            <WeeklyActivity activeDays={stats?.activeDays ?? []} />
          </div>
        </div>

        {/* Two column: Weak + Strong areas */}
        {(profile.weak_areas.length > 0 || profile.strong_areas.length > 0) && (
          <div className="grid md:grid-cols-2 gap-4">
            {profile.weak_areas.length > 0 && (
              <SkillSection
                title="Precisa de atenção"
                icon="🎯"
                areas={profile.weak_areas}
                color="orange"
                barColor="bg-orange-400"
                inverted
              />
            )}
            {profile.strong_areas.length > 0 && (
              <SkillSection
                title="Pontos fortes"
                icon="💪"
                areas={profile.strong_areas}
                color="emerald"
                barColor="bg-emerald-500"
              />
            )}
          </div>
        )}

        {/* Mistakes */}
        {profile.mistake_log.length > 0 && (
          <MistakesCard mistakes={profile.mistake_log} />
        )}
      </main>
    </div>
  )
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({
  icon, label, value, sub, accent,
}: { icon: string; label: string; value: string; sub?: string; accent: 'yellow' | 'orange' | 'blue' | 'green' }) {
  const styles = {
    yellow: 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300',
    orange: 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300',
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300',
    green: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300',
  }
  return (
    <div className={`rounded-2xl p-4 ${styles[accent]}`}>
      <span className="text-2xl">{icon}</span>
      <p className="text-2xl font-bold mt-2 leading-none">{value}</p>
      <p className="text-xs opacity-70 mt-1">{label}</p>
      {sub && <p className="text-xs opacity-50">{sub}</p>}
    </div>
  )
}

function CEFRJourney({ currentLevel }: { currentLevel: CEFRLevel }) {
  const currentIndex = CEFR_ORDER.indexOf(currentLevel)

  return (
    <div className="relative">
      {/* Track line */}
      <div className="absolute top-5 left-5 right-5 h-0.5 bg-slate-100 dark:bg-slate-800" />
      <div
        className="absolute top-5 left-5 h-0.5 bg-gradient-to-r from-emerald-400 to-emerald-500 transition-all duration-700"
        style={{ width: `${(currentIndex / (CEFR_ORDER.length - 1)) * 100}%` }}
      />

      {/* Nodes */}
      <div className="relative flex justify-between">
        {CEFR_ORDER.map((level, i) => {
          const meta = LEVEL_META[level]
          const isPast = i < currentIndex
          const isCurrent = i === currentIndex
          const isFuture = i > currentIndex

          return (
            <div key={level} className="flex flex-col items-center gap-1.5">
              <div
                className={`
                  w-10 h-10 rounded-full flex items-center justify-center text-lg z-10 relative transition-all
                  ${isCurrent ? `${meta.bgColor} ring-2 ${meta.ringColor} ring-offset-2 ring-offset-white dark:ring-offset-slate-900 shadow-lg ${meta.glowColor}` : ''}
                  ${isPast ? 'bg-emerald-100 dark:bg-emerald-900/40' : ''}
                  ${isFuture ? 'bg-slate-100 dark:bg-slate-800' : ''}
                `}
              >
                {isPast ? <span className="text-emerald-500 text-sm font-bold">✓</span> : meta.emoji}
              </div>
              <span className={`text-xs font-semibold ${isCurrent ? meta.textColor : isFuture ? 'text-slate-300 dark:text-slate-600' : 'text-slate-400 dark:text-slate-500'}`}>
                {level}
              </span>
            </div>
          )
        })}
      </div>

      {/* Current level label */}
      <div className="mt-4 text-center">
        <span className={`text-xs font-medium ${LEVEL_META[currentLevel].textColor}`}>
          Você está aqui: {currentLevel} · {LEVEL_META[currentLevel].name}
        </span>
      </div>
    </div>
  )
}

function WeeklyActivity({ activeDays }: { activeDays: string[] }) {
  const days = getLast7Days()
  const activeSet = new Set(activeDays)

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 mb-3">
        {days.map(({ iso, dayLabel, isToday }) => {
          const isActive = activeSet.has(iso)
          return (
            <div key={iso} className="flex flex-col items-center gap-1.5">
              <span className="text-xs text-slate-400 dark:text-slate-500 font-medium">{dayLabel}</span>
              <div
                className={`
                  w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold transition-all
                  ${isActive ? 'bg-emerald-500 text-white shadow-sm shadow-emerald-200' : ''}
                  ${!isActive && isToday ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 ring-1 ring-emerald-300' : ''}
                  ${!isActive && !isToday ? 'bg-slate-100 dark:bg-slate-800 text-slate-300 dark:text-slate-600' : ''}
                `}
              >
                {isActive ? '✓' : isToday ? '·' : ''}
              </div>
            </div>
          )
        })}
      </div>
      <p className="text-xs text-slate-400 dark:text-slate-500 text-center">
        {activeDays.length} de 7 dias ativos esta semana
        {activeDays.length >= 5 ? ' 🔥' : activeDays.length === 0 ? ' — comece hoje!' : ''}
      </p>
    </div>
  )
}

function SkillSection({
  title, icon, areas, color, barColor, inverted = false,
}: {
  title: string; icon: string; areas: string[]; color: string; barColor: string; inverted?: boolean
}) {
  const bgMap: Record<string, string> = {
    orange: 'bg-orange-50 dark:bg-orange-900/10 border-orange-100 dark:border-orange-900/30',
    emerald: 'bg-emerald-50 dark:bg-emerald-900/10 border-emerald-100 dark:border-emerald-900/30',
  }
  const textMap: Record<string, string> = {
    orange: 'text-orange-600 dark:text-orange-400',
    emerald: 'text-emerald-600 dark:text-emerald-400',
  }

  return (
    <div className={`rounded-2xl border p-5 ${bgMap[color] ?? bgMap.emerald}`}>
      <h3 className={`text-sm font-semibold mb-3 flex items-center gap-1.5 ${textMap[color] ?? textMap.emerald}`}>
        <span>{icon}</span>
        <span>{title}</span>
      </h3>
      <div className="space-y-3">
        {areas.slice(0, 5).map((area, i) => {
          const width = inverted
            ? Math.max(20, 85 - i * 15)
            : Math.max(40, 100 - i * 12)
          return (
            <div key={area}>
              <div className="flex justify-between items-center mb-1">
                <span className="text-xs text-slate-600 dark:text-slate-300 capitalize">{area}</span>
                <span className="text-xs text-slate-400">{width}%</span>
              </div>
              <div className="w-full bg-white/60 dark:bg-slate-800/60 rounded-full h-1.5">
                <div
                  className={`h-1.5 rounded-full ${barColor} transition-all duration-700`}
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MistakesCard({ mistakes }: { mistakes: UserProfile['mistake_log'] }) {
  const top = [...mistakes].sort((a, b) => b.count - a.count).slice(0, 4)

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
      <h3 className="text-sm font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
        <span>🔍</span> Erros mais frequentes
      </h3>
      <div className="grid grid-cols-2 gap-2">
        {top.map((entry) => (
          <div
            key={entry.type}
            className="flex items-center justify-between bg-slate-50 dark:bg-slate-800 rounded-xl px-3 py-2"
          >
            <span className="text-xs text-slate-600 dark:text-slate-300 capitalize truncate">
              {entry.type.replace(/_/g, ' ')}
            </span>
            <span className="text-xs font-bold bg-red-100 dark:bg-red-900/30 text-red-500 dark:text-red-400 rounded-full px-2 py-0.5 ml-2 flex-shrink-0">
              {entry.count}×
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="text-center">
        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 to-blue-500 flex items-center justify-center mx-auto mb-4 animate-pulse">
          <span className="text-white text-xl font-bold">E</span>
        </div>
        <p className="text-slate-400 dark:text-slate-500 text-sm">Carregando seu perfil...</p>
      </div>
    </div>
  )
}

// ─── Utilities ────────────────────────────────────────────────────────────────

function getGreeting(name: string): string {
  const hour = new Date().getHours()
  const firstName = name.split(' ')[0]
  if (hour < 12) return `Bom dia, ${firstName}!`
  if (hour < 18) return `Boa tarde, ${firstName}!`
  return `Boa noite, ${firstName}!`
}

function getInitials(name: string): string {
  const parts = name.trim().split(' ').filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function getLast7Days() {
  const today = new Date()
  const DAY_LABELS = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today)
    d.setDate(today.getDate() - (6 - i))
    const iso = d.toISOString().split('T')[0]
    const isToday = i === 6
    return {
      iso,
      dayLabel: DAY_LABELS[d.getDay()],
      isToday,
    }
  })
}

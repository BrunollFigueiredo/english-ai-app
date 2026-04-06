import type { UserProfile } from '../types'
import { getWeeklyStats } from '../skills/progressSkill'
import { useEffect, useState } from 'react'

interface ProgressDashboardProps {
  profile: UserProfile
}

interface WeeklyStats {
  sessionsThisWeek: number
  xpThisWeek: number
  exercisesThisWeek: number
  daysActiveThisWeek: number
}

export default function ProgressDashboard({ profile }: ProgressDashboardProps) {
  const [stats, setStats] = useState<WeeklyStats | null>(null)

  useEffect(() => {
    getWeeklyStats(profile.id).then(setStats).catch(() => {})
  }, [profile.id])

  return (
    <div className="space-y-4">
      {/* Stats grid */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          emoji="⚡"
          label="XP Total"
          value={profile.xp.toLocaleString()}
          color="yellow"
        />
        <StatCard
          emoji="🔥"
          label="Sequência"
          value={`${profile.streak_days} dias`}
          color="orange"
        />
        {stats && (
          <>
            <StatCard
              emoji="📚"
              label="Exercícios (semana)"
              value={stats.exercisesThisWeek.toString()}
              color="blue"
            />
            <StatCard
              emoji="📅"
              label="Dias ativos (semana)"
              value={`${stats.daysActiveThisWeek}/7`}
              color="green"
            />
          </>
        )}
      </div>

      {/* Áreas fracas */}
      {profile.weak_areas.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
          <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-2">
            🎯 Foco recomendado
          </h3>
          <div className="flex flex-wrap gap-2">
            {profile.weak_areas.map((area) => (
              <span
                key={area}
                className="text-xs bg-orange-50 dark:bg-orange-900/30 text-orange-600 dark:text-orange-300 border border-orange-200 dark:border-orange-700 px-2 py-1 rounded-full"
              >
                {area}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Pontos fortes */}
      {profile.strong_areas.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
          <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-2">
            💪 Pontos fortes
          </h3>
          <div className="flex flex-wrap gap-2">
            {profile.strong_areas.map((area) => (
              <span
                key={area}
                className="text-xs bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 px-2 py-1 rounded-full"
              >
                {area}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Erros recorrentes */}
      {profile.mistake_log.length > 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-slate-100 dark:border-slate-700">
          <h3 className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-2">
            🔍 Erros mais comuns
          </h3>
          <div className="space-y-2">
            {profile.mistake_log
              .sort((a, b) => b.count - a.count)
              .slice(0, 3)
              .map((entry) => (
                <div key={entry.type} className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-400">
                    {entry.type.replace(/_/g, ' ')}
                  </span>
                  <span className="text-xs bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-300 px-2 py-0.5 rounded-full">
                    {entry.count}x
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({
  emoji,
  label,
  value,
  color,
}: {
  emoji: string
  label: string
  value: string
  color: 'yellow' | 'orange' | 'blue' | 'green'
}) {
  const colorMap = {
    yellow: 'bg-yellow-50 dark:bg-yellow-900/20 text-yellow-700 dark:text-yellow-300',
    orange: 'bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-300',
    blue: 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300',
    green: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300',
  }

  return (
    <div className={`rounded-xl p-4 ${colorMap[color]}`}>
      <div className="text-2xl mb-1">{emoji}</div>
      <div className="text-xl font-bold">{value}</div>
      <div className="text-xs opacity-70 mt-0.5">{label}</div>
    </div>
  )
}

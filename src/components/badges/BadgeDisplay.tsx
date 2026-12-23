'use client'

import { useState, useEffect } from 'react'
import { Award, ChevronRight, Lock, Sparkles, TrendingUp } from 'lucide-react'

interface Badge {
  id: string
  name: string
  description: string
  icon: string
  color: string
  category: 'sales' | 'beats' | 'community' | 'quality' | 'special'
  rarity: 'common' | 'rare' | 'epic' | 'legendary'
}

interface Level {
  level: number
  name: string
  minXP: number
  color: string
  xp: number
  nextLevelXP: number | null
  progress: number
}

interface BadgeData {
  badges: Badge[]
  totalBadges: number
  maxBadges: number
  level: Level
  nextBadges: Badge[]
  stats: any
}

const RARITY_STYLES: Record<string, { bg: string; border: string; glow: string }> = {
  common: { bg: 'bg-panel2', border: 'border-line', glow: '' },
  rare: { bg: 'bg-panel2', border: 'border-line', glow: '' },
  epic: {
    bg: 'bg-panel2',
    border: 'border-line',
    glow: 'shadow-[0_0_15px_rgba(168,85,247,0.1)]',
  },
  legendary: {
    bg: 'bg-panel2',
    border: 'border-line',
    glow: 'shadow-[0_0_20px_rgba(255,215,0,0.15)]',
  },
}

const RARITY_LABELS: Record<string, string> = {
  common: 'Commun',
  rare: 'Rare',
  epic: 'Epique',
  legendary: 'Legendaire',
}

const CATEGORY_LABELS: Record<string, string> = {
  sales: 'Ventes',
  beats: 'Beats',
  community: 'Communaute',
  quality: 'Qualite',
  special: 'Special',
}

// ─── COMPACT BADGE GRID (for profile page) ───
export function BadgeGrid({ userId }: { userId: string }) {
  const [data, setData] = useState<BadgeData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function fetchBadges() {
      try {
        const res = await fetch(`/api/badges?userId=${userId}`)
        if (res.ok) {
          const json = await res.json()
          setData(json)
        }
      } catch {
        // silent
      } finally {
        setLoading(false)
      }
    }
    fetchBadges()
  }, [userId])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="w-5 h-5 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!data || data.badges.length === 0) {
    return (
      <div className="text-center py-8">
        <Award size={36} className="mx-auto mb-3 text-gray-600" />
        <p className="text-gray-400 text-sm font-bold">Aucun badge pour le moment</p>
        <p className="text-gray-600 text-xs mt-1">Les badges sont debloques automatiquement</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {/* Level bar */}
      <div className="flex items-center gap-4 p-4 rounded-xl bg-panel border border-line">
        <div
          className="w-14 h-14 rounded-xl flex items-center justify-center text-2xl font-bold shrink-0"
          style={{ background: `${data.level.color}15`, color: data.level.color }}
        >
          {data.level.level}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-bold text-white">{data.level.name}</span>
            <span className="text-xs text-gray-500">{data.level.xp} XP</span>
          </div>
          <div className="w-full h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-1000"
              style={{
                width: `${data.level.progress}%`,
                background: `linear-gradient(90deg, ${data.level.color}, ${data.level.color}aa)`,
              }}
            />
          </div>
          {data.level.nextLevelXP && (
            <div className="text-xs text-gray-600 mt-1">
              {data.level.nextLevelXP - data.level.xp} XP pour le prochain niveau
            </div>
          )}
        </div>
      </div>

      {/* Badge count */}
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-white flex items-center gap-2">
          <Sparkles size={14} className="text-yellow-400" />
          {data.totalBadges} / {data.maxBadges} badges
        </span>
      </div>

      {/* Badge grid */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
        {data.badges.map((badge) => {
          const style = RARITY_STYLES[badge.rarity]
          return (
            <div
              key={badge.id}
              className={`group relative flex flex-col items-center p-3 rounded-xl border ${style.bg} ${style.border} ${style.glow} transition-transform cursor-default`}
            >
              <span className="text-2xl mb-1.5">{badge.icon}</span>
              <span className="text-xs font-bold text-white text-center leading-tight">
                {badge.name}
              </span>
              <span
                className="text-xs font-bold mt-1 px-1.5 py-0.5 rounded"
                style={{ color: badge.color, background: `${badge.color}15` }}
              >
                {RARITY_LABELS[badge.rarity]}
              </span>

              {/* Tooltip */}
              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2.5 rounded-lg bg-panel2 border border-line opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 pointer-events-none">
                <div className="text-xs font-bold text-white mb-0.5">{badge.name}</div>
                <div className="text-xs text-gray-400 leading-relaxed">{badge.description}</div>
                <div className="text-xs text-gray-600 mt-1">{CATEGORY_LABELS[badge.category]}</div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Next badges to unlock */}
      {data.nextBadges.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-3">
            <Lock size={12} className="text-gray-500" />
            <span className="text-xs font-bold text-gray-500">Prochains badges</span>
          </div>
          <div className="space-y-2">
            {data.nextBadges.map((badge) => (
              <div
                key={badge.id}
                className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.02] border border-line opacity-50"
              >
                <span className="text-lg grayscale">{badge.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-gray-400">{badge.name}</div>
                  <div className="text-xs text-gray-600 truncate">{badge.description}</div>
                </div>
                <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-white/5 text-gray-600">
                  {RARITY_LABELS[badge.rarity]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

// ─── INLINE BADGE ROW (for profile header) ───
export function BadgeRow({ userId }: { userId: string }) {
  const [badges, setBadges] = useState<Badge[]>([])
  const [level, setLevel] = useState<Level | null>(null)

  useEffect(() => {
    async function fetchBadges() {
      try {
        const res = await fetch(`/api/badges?userId=${userId}`)
        if (res.ok) {
          const json = await res.json()
          setBadges(json.badges.slice(0, 5)) // Show top 5
          setLevel(json.level)
        }
      } catch {
        // silent
      }
    }
    fetchBadges()
  }, [userId])

  if (badges.length === 0 && !level) return null

  return (
    <div className="flex items-center gap-2 flex-wrap">
      {level && (
        <span
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold"
          style={{
            color: level.color,
            background: `${level.color}15`,
            border: `1px solid ${level.color}25`,
          }}
        >
          <TrendingUp size={10} /> Nv.{level.level} {level.name}
        </span>
      )}
      {badges.map((badge) => (
        <span
          key={badge.id}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold cursor-default"
          style={{
            color: badge.color,
            background: `${badge.color}15`,
            border: `1px solid ${badge.color}25`,
          }}
          title={badge.description}
        >
          {badge.icon} {badge.name}
        </span>
      ))}
    </div>
  )
}

// ─── DASHBOARD BADGES TAB ───
export function BadgesFullView({ userId }: { userId: string }) {
  const [data, setData] = useState<BadgeData | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedCategory, setSelectedCategory] = useState<string>('all')

  useEffect(() => {
    async function fetchBadges() {
      try {
        const res = await fetch(`/api/badges?userId=${userId}`)
        if (res.ok) {
          const json = await res.json()
          setData(json)
        }
      } catch {
        // silent
      } finally {
        setLoading(false)
      }
    }
    fetchBadges()
  }, [userId])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="w-6 h-6 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!data) return null

  const categories = ['all', 'sales', 'beats', 'community', 'quality', 'special']
  const filtered =
    selectedCategory === 'all'
      ? data.badges
      : data.badges.filter((b) => b.category === selectedCategory)

  const categoryLabels: Record<string, string> = {
    all: 'Tous',
    ...CATEGORY_LABELS,
  }

  return (
    <div className="space-y-6">
      {/* Level Card */}
      <div
        className="relative overflow-hidden rounded-xl border border-line p-6"
        style={{
          background: `linear-gradient(135deg, ${data.level.color}08, ${data.level.color}03)`,
        }}
      >
        <div
          className="absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl opacity-20"
          style={{ background: data.level.color }}
        />
        <div className="relative flex items-center gap-5">
          <div
            className="w-20 h-20 rounded-2xl flex items-center justify-center text-4xl font-bold shrink-0"
            style={{
              background: `${data.level.color}15`,
              color: data.level.color,
              border: `2px solid ${data.level.color}30`,
            }}
          >
            {data.level.level}
          </div>
          <div className="flex-1">
            <div className="text-xs text-gray-500 mb-0.5">Niveau</div>
            <div className="text-xl font-bold text-white mb-2">{data.level.name}</div>
            <div className="w-full h-3 rounded-full bg-white/5 overflow-hidden mb-1">
              <div
                className="h-full rounded-full transition-all duration-1000"
                style={{
                  width: `${data.level.progress}%`,
                  background: `linear-gradient(90deg, ${data.level.color}, ${data.level.color}aa)`,
                }}
              />
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400 font-bold">{data.level.xp} XP</span>
              {data.level.nextLevelXP && (
                <span className="text-gray-600">{data.level.nextLevelXP} XP requis</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3 rounded-xl bg-panel border border-line text-center">
          <div className="text-xl font-bold text-white">{data.totalBadges}</div>
          <div className="text-xs text-gray-500">Badges gagnes</div>
        </div>
        <div className="p-3 rounded-xl bg-panel border border-line text-center">
          <div className="text-xl font-bold text-gray-400">{data.maxBadges - data.totalBadges}</div>
          <div className="text-xs text-gray-500">A debloquer</div>
        </div>
        <div className="p-3 rounded-xl bg-panel border border-line text-center">
          <div className="text-xl font-bold" style={{ color: data.level.color }}>
            {data.level.level}
          </div>
          <div className="text-xs text-gray-500">Niveau</div>
        </div>
        <div className="p-3 rounded-xl bg-panel border border-line text-center">
          <div className="text-xl font-bold text-yellow-400">{data.level.xp}</div>
          <div className="text-xs text-gray-500">XP Total</div>
        </div>
      </div>

      {/* Guide badges */}
      <details className="rounded-xl bg-panel border border-line p-4 group">
        <summary className="text-sm font-bold text-white cursor-pointer flex items-center gap-2 list-none">
          <span className="text-yellow-400">💡</span> Comment ça marche ?
          <span className="ml-auto text-xs text-gray-500 group-open:rotate-180 transition-transform">
            ▼
          </span>
        </summary>
        <div className="mt-4 space-y-4 text-xs text-gray-400 leading-relaxed">
          <div>
            <div className="text-white font-bold mb-1">🎯 Comment gagner des badges ?</div>
            <p>
              Chaque badge se débloque automatiquement dès que tu atteins un objectif : ventes,
              uploads, followers, ratings.
            </p>
          </div>
          <div>
            <div className="text-white font-bold mb-1">📊 Les 5 catégories</div>
            <ul className="space-y-1 pl-4 list-disc">
              <li>
                <strong className="text-emerald-400">Ventes</strong> — Nombre de beats vendus (1ère
                vente, 5, 25, 100...)
              </li>
              <li>
                <strong className="text-blue-400">Beats</strong> — Nombre de beats uploads et actifs
              </li>
              <li>
                <strong className="text-purple-400">Community</strong> — Followers et participations
                aux enchères
              </li>
              <li>
                <strong className="text-amber-400">Quality</strong> — Ratings positifs et taux de
                vente
              </li>
              <li>
                <strong className="text-red-400">Special</strong> — Badges exclusifs (early adopter,
                milestones)
              </li>
            </ul>
          </div>
          <div>
            <div className="text-white font-bold mb-1">✨ Les 4 raretés</div>
            <ul className="space-y-1 pl-4 list-disc">
              <li>
                <span className="text-gray-400 font-semibold">Commun</span> — Objectifs faciles à
                obtenir
              </li>
              <li>
                <span className="text-blue-400 font-semibold">Rare</span> — Demande un peu
                d'investissement
              </li>
              <li>
                <span className="text-purple-400 font-semibold">Épique</span> — Réservé aux
                beatmakers actifs
              </li>
              <li>
                <span className="text-yellow-400 font-semibold">Légendaire</span> — Le top du
                marketplace
              </li>
            </ul>
          </div>
          <div>
            <div className="text-white font-bold mb-1">⭐ Niveau et XP</div>
            <p>
              Chaque badge te donne des points XP. Cumule-les pour monter en niveau et débloquer des
              privilèges.
            </p>
            <div className="mt-2 space-y-1">
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#6b7280',
                    background: '#6b728020',
                    border: '1px solid #6b728040',
                  }}
                >
                  1
                </span>
                <span className="text-gray-300 font-semibold">Débutant</span>
                <span className="text-gray-600 ml-auto">0 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#3b82f6',
                    background: '#3b82f620',
                    border: '1px solid #3b82f640',
                  }}
                >
                  2
                </span>
                <span className="text-gray-300 font-semibold">Amateur</span>
                <span className="text-gray-600 ml-auto">100 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#8b5cf6',
                    background: '#8b5cf620',
                    border: '1px solid #8b5cf640',
                  }}
                >
                  3
                </span>
                <span className="text-gray-300 font-semibold">Semi-Pro</span>
                <span className="text-gray-600 ml-auto">300 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#f59e0b',
                    background: '#f59e0b20',
                    border: '1px solid #f59e0b40',
                  }}
                >
                  4
                </span>
                <span className="text-gray-300 font-semibold">Professionnel</span>
                <span className="text-gray-600 ml-auto">700 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#ef4444',
                    background: '#ef444420',
                    border: '1px solid #ef444440',
                  }}
                >
                  5
                </span>
                <span className="text-gray-300 font-semibold">Expert</span>
                <span className="text-gray-600 ml-auto">1500 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: 'rgb(var(--c-ink))',
                    background: 'rgb(var(--c-ink) / 0.1)',
                    border: '1px solid rgb(var(--c-ink) / 0.3)',
                  }}
                >
                  6
                </span>
                <span className="text-gray-300 font-semibold">Maître</span>
                <span className="text-gray-600 ml-auto">3000 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#a855f7',
                    background: '#a855f720',
                    border: '1px solid #a855f740',
                  }}
                >
                  7
                </span>
                <span className="text-gray-300 font-semibold">Légende</span>
                <span className="text-gray-600 ml-auto">6000 XP</span>
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 rounded-md text-xs font-bold"
                  style={{
                    color: '#ffd700',
                    background: '#ffd70020',
                    border: '1px solid #ffd70040',
                  }}
                >
                  8
                </span>
                <span className="text-gray-300 font-semibold">Icône 318</span>
                <span className="text-gray-600 ml-auto">10000 XP</span>
              </div>
            </div>
          </div>
        </div>
      </details>

      {/* Category filter */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
              selectedCategory === cat
                ? 'bg-ink/10 text-ink border border-ink/20'
                : 'text-gray-400 hover:text-white hover:bg-white/5 border border-transparent'
            }`}
          >
            {categoryLabels[cat]}
          </button>
        ))}
      </div>

      {/* Earned badges */}
      <div>
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Sparkles size={14} className="text-yellow-400" />
          Badges debloques ({filtered.length})
        </h3>
        {filtered.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm">
            Aucun badge dans cette categorie
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filtered.map((badge) => {
              const style = RARITY_STYLES[badge.rarity]
              return (
                <div
                  key={badge.id}
                  className={`flex flex-col items-center p-4 rounded-xl border ${style.bg} ${style.border} ${style.glow} transition-transform`}
                >
                  <span className="text-3xl mb-2">{badge.icon}</span>
                  <span className="text-xs font-bold text-white text-center">{badge.name}</span>
                  <span className="text-xs text-gray-400 text-center mt-1 leading-tight">
                    {badge.description}
                  </span>
                  <span
                    className="text-xs font-bold mt-2 px-2 py-0.5 rounded"
                    style={{ color: badge.color, background: `${badge.color}15` }}
                  >
                    {RARITY_LABELS[badge.rarity]}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Next badges */}
      {data.nextBadges.length > 0 && (
        <div>
          <h3 className="text-sm font-bold text-gray-400 mb-3 flex items-center gap-2">
            <Lock size={14} />
            Prochains objectifs
          </h3>
          <div className="space-y-2">
            {data.nextBadges.map((badge) => (
              <div
                key={badge.id}
                className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.02] border border-line"
              >
                <span className="text-2xl grayscale opacity-40">{badge.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-gray-300">{badge.name}</div>
                  <div className="text-xs text-gray-600">{badge.description}</div>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/5 text-gray-600 shrink-0">
                  {RARITY_LABELS[badge.rarity]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

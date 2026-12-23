'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import Header from '@/components/layout/Header'
import Link from 'next/link'
import {
  Users,
  Music,
  Gavel,
  TrendingUp,
  DollarSign,
  BarChart3,
  Trophy,
  Loader2,
  Shield,
  Disc,
  Zap,
  Target,
  Crown,
  Star,
} from 'lucide-react'

interface PublicStats {
  overview: {
    totalUsers: number
    totalProducers: number
    totalBeats: number
    totalAuctions: number
    activeAuctions: number
    totalBids: number
    // Champs de ventes : présents uniquement pour l'admin
    completedAuctions?: number
    totalVolume?: number
    avgPrice?: number
    maxPrice?: number
  }
  salesVisible?: boolean
  topGenres: { name: string; count: number }[]
  recentSales: {
    id: string
    finalPrice: number | null
    licenseType: string
    paidAt: string
    beat: {
      title: string
      genre: string
      coverImage: string | null
      producer: { name: string; displayName: string | null; avatar: string | null }
    }
  }[]
  topProducers: {
    id: string
    name: string
    displayName: string | null
    avatar: string | null
    totalSales: number
    rating: number
    _count: { beats: number }
  }[]
}

function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    const duration = 1500
    const start = Date.now()
    const step = () => {
      const elapsed = Date.now() - start
      const progress = Math.min(elapsed / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3) // easeOutCubic
      setDisplay(Math.floor(eased * value))
      if (progress < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  }, [value])

  return (
    <>
      {display.toLocaleString('fr-FR')}
      {suffix}
    </>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  suffix,
  color,
}: {
  icon: any
  label: string
  value: number
  suffix?: string
  color: string
}) {
  const colors: Record<string, string> = {
    red: 'border-line',
    purple: 'border-line',
    blue: 'border-line',
    green: 'border-line',
    yellow: 'border-line',
    orange: 'border-line',
  }
  const iconColors: Record<string, string> = {
    red: 'text-gray-400',
    purple: 'text-gray-400',
    blue: 'text-gray-400',
    green: 'text-gray-400',
    yellow: 'text-gray-400',
    orange: 'text-gray-400',
  }

  return (
    <div className={`bg-panel ${colors[color]} border rounded-2xl p-6 text-center`}>
      <Icon size={28} className={`mx-auto mb-3 ${iconColors[color]}`} />
      <p className="text-3xl font-bold text-white mb-1">
        <AnimatedCounter value={value} suffix={suffix} />
      </p>
      <p className="text-xs text-gray-400 font-semibold">{label}</p>
    </div>
  )
}

export default function StatsPage() {
  const [stats, setStats] = useState<PublicStats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/stats/public')
      .then((r) => r.json())
      .then((data) => {
        if (data.overview) setStats(data)
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <div className="flex items-center justify-center h-[calc(100vh-80px)]">
          <Loader2 className="animate-spin text-gray-400" size={32} />
        </div>
      </div>
    )
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-paper">
        <Header />
        <div className="text-center py-20 text-gray-500">
          Impossible de charger les statistiques
        </div>
      </div>
    )
  }

  const { overview } = stats
  const maxGenreCount = stats.topGenres[0]?.count || 1

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Hero */}
        <div className="text-center mb-12">
          <h1 className="h1 mb-3">
            318 LEGAACY
            <span className="block">en chiffres</span>
          </h1>
          <p className="text-gray-500 max-w-lg mx-auto">
            La première plateforme d'enchères de beats en France. Découvre nos statistiques en
            direct.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-12">
          <StatCard icon={Users} label="Utilisateurs" value={overview.totalUsers} color="blue" />
          <StatCard
            icon={Shield}
            label="Producteurs"
            value={overview.totalProducers}
            color="purple"
          />
          <StatCard icon={Music} label="Beats actifs" value={overview.totalBeats} color="red" />
          <StatCard
            icon={Gavel}
            label="Enchères totales"
            value={overview.totalAuctions}
            color="orange"
          />
          <StatCard
            icon={Zap}
            label="Enchères en cours"
            value={overview.activeAuctions}
            color="green"
          />
          {stats.salesVisible && (
            <StatCard
              icon={Trophy}
              label="Ventes complétées (admin)"
              value={overview.completedAuctions ?? 0}
              color="yellow"
            />
          )}
          <StatCard icon={Target} label="Mises placées" value={overview.totalBids} color="blue" />
          {stats.salesVisible && (
            <StatCard
              icon={DollarSign}
              label="Volume total (admin)"
              value={Math.round(overview.totalVolume ?? 0)}
              suffix=" EUR"
              color="green"
            />
          )}
        </div>

        {/* Prix moyens */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-12">
          {stats.salesVisible && (
            <div className="bg-panel border border-line rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-400 mb-4 flex items-center gap-2">
                <TrendingUp size={16} className="text-green-500" />
                Prix moyens
              </h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-2xl font-bold text-white">
                    {(overview.avgPrice ?? 0).toFixed(0)}&euro;
                  </p>
                  <p className="text-xs text-gray-500">Prix moyen</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-white">
                    {(overview.maxPrice ?? 0).toFixed(0)}&euro;
                  </p>
                  <p className="text-xs text-gray-500">Vente record</p>
                </div>
              </div>
            </div>
          )}

          {/* Top Genres */}
          <div className="bg-panel border border-line rounded-2xl p-6">
            <h3 className="text-sm font-bold text-gray-400 mb-4 flex items-center gap-2">
              <Disc size={16} className="text-purple-500" />
              Genres populaires
            </h3>
            <div className="space-y-2">
              {stats.topGenres.map((g, i) => (
                <div key={g.name} className="flex items-center gap-3">
                  <span className="text-xs text-gray-500 w-4">{i + 1}</span>
                  <div className="flex-1">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm font-semibold text-white">{g.name}</span>
                      <span className="text-xs text-gray-500">{g.count} beats</span>
                    </div>
                    <div className="h-1.5 bg-panel2 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-1000 bg-ink text-paper"
                        style={{ width: `${(g.count / maxGenreCount) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              ))}
              {stats.topGenres.length === 0 && (
                <p className="text-gray-600 text-sm">Aucun genre disponible</p>
              )}
            </div>
          </div>
        </div>

        {/* Top Producteurs */}
        {stats.topProducers.length > 0 && (
          <div className="mb-12">
            <h2 className="h2 mb-6 flex items-center gap-3">
              <Crown size={24} className="text-yellow-500" />
              Top Producteurs
            </h2>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {stats.topProducers.map((p, i) => (
                <Link
                  key={p.id}
                  href={`/producer/${p.id}`}
                  className="bg-panel border border-line rounded-2xl p-4 text-center hover:border-ink/30 transition group"
                >
                  <div className="relative inline-block mb-3">
                    {p.avatar ? (
                      <Image
                        src={p.avatar}
                        alt=""
                        width={56}
                        height={56}
                        className="w-14 h-14 rounded-full object-cover mx-auto"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold mx-auto bg-panel2 text-ink">
                        {(p.displayName || p.name)[0]?.toUpperCase()}
                      </div>
                    )}
                    {i < 3 && (
                      <span
                        className={`absolute -top-1 -right-1 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                          i === 0
                            ? 'bg-panel2 text-ink'
                            : i === 1
                              ? 'bg-gray-400 text-black'
                              : 'bg-panel2 text-ink'
                        }`}
                      >
                        {i + 1}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-bold text-white truncate group-hover:text-ink transition">
                    {p.displayName || p.name}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {p.totalSales} vente{p.totalSales > 1 ? 's' : ''}
                  </p>
                  <p className="text-xs text-gray-600">
                    {p._count.beats} beat{p._count.beats > 1 ? 's' : ''}
                  </p>
                  {p.rating > 0 && (
                    <div className="flex items-center justify-center gap-0.5 mt-1">
                      <Star size={10} className="text-yellow-500 fill-yellow-500" />
                      <span className="text-xs text-yellow-500 font-bold">
                        {p.rating.toFixed(1)}
                      </span>
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Dernières ventes */}
        {stats.recentSales.length > 0 && (
          <div className="mb-12">
            <h2 className="h2 mb-6 flex items-center gap-3">
              <Trophy size={24} className="text-green-500" />
              Dernières ventes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {stats.recentSales.map((sale) => (
                <Link
                  key={sale.id}
                  href={`/auction/${sale.id}`}
                  className="bg-panel border border-line rounded-2xl overflow-hidden hover:border-green-500/30 transition group"
                >
                  <div className="relative h-20 bg-panel2">
                    {sale.beat.coverImage && (
                      <Image
                        src={sale.beat.coverImage}
                        alt=""
                        fill
                        className="absolute inset-0 object-cover opacity-20"
                      />
                    )}
                    <div className="absolute inset-0 bg-panel2" />
                    <div className="absolute bottom-2 right-2">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded ${
                          sale.licenseType === 'EXCLUSIVE'
                            ? 'bg-purple-500/20 text-purple-400'
                            : sale.licenseType === 'PREMIUM'
                              ? 'bg-yellow-500/20 text-yellow-400'
                              : 'bg-gray-500/20 text-gray-400'
                        }`}
                      >
                        {sale.licenseType}
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="text-sm font-bold text-white truncate group-hover:text-green-400 transition">
                      {sale.beat.title}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {sale.beat.producer.displayName || sale.beat.producer.name}
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-line">
                      <span className="text-lg font-bold text-green-400">
                        {sale.finalPrice}&euro;
                      </span>
                      <span className="text-xs text-gray-600">
                        {sale.paidAt && new Date(sale.paidAt).toLocaleDateString('fr-FR')}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="text-center border border-line p-10 bg-panel">
          <h2 className="h2 mb-2">Rejoins la communauté</h2>
          <p className="text-gray-400 mb-6 max-w-md mx-auto">
            Que tu sois beatmaker ou artiste, 318 LEGAACY est la plateforme qu&apos;il te faut.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/marketplace"
              className="px-6 py-3 rounded-xl font-bold text-sm bg-ink text-paper hover:opacity-85"
            >
              Voir les enchères
            </Link>
            <Link
              href="/register"
              className="px-6 py-3 rounded-xl font-bold text-sm text-white border border-line hover:border-ink/50 transition"
            >
              Créer un compte
            </Link>
          </div>
        </div>
      </main>
    </div>
  )
}

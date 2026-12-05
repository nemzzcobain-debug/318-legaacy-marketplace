'use client'

import { useState, useEffect } from 'react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import Header from '@/components/layout/Header'
import AudioPlayer from '@/components/audio/AudioPlayer'
import CountdownTimer from '@/components/ui/CountdownTimer'
import Breadcrumbs from '@/components/ui/Breadcrumbs'
import Link from 'next/link'
import {
  Shield, Star, Play, Pause, Music, Gavel,
  Clock, Users, Calendar, Loader2,
  Disc, Headphones, Award, BarChart3, MessageCircle, ArrowLeft
} from 'lucide-react'
import LikeButton from '@/components/ui/LikeButton'
import FollowButton from '@/components/ui/FollowButton'
import ReviewSection from '@/components/reviews/ReviewSection'
import { BadgeGrid } from '@/components/badges/BadgeDisplay'
import ShareButton from '@/components/ui/ShareButton'
import ReportButton from '@/components/ui/ReportButton'

interface ProducerProfile {
  id: string
  name: string
  displayName: string | null
  avatar: string | null
  bio: string | null
  producerBio: string | null
  producerStatus: string | null
  rating: number
  beats: Beat[]
  stats: {
    totalBeats: number
    totalAuctions: number
    totalPlays: number
    totalLikes: number
    totalFollowers: number
    memberSince: string
  }
}

interface Beat {
  id: string
  title: string
  genre: string
  mood: string | null
  bpm: number
  key: string | null
  audioUrl: string
  coverImage: string | null
  plays: number
  status: string
  createdAt: string
  _count: { likes: number }
  auctions: {
    id: string
    status: string
    currentBid: number
    startPrice: number
    totalBids: number
    endTime: string
    licenseType: string
  }[]
}

function memberSince(dateStr: string): string {
  const date = new Date(dateStr)
  return date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}

interface ProducerClientProps {
  producerId: string
}

export default function ProducerClient({ producerId }: ProducerClientProps) {

  const searchParams = useSearchParams()
  const isAdminPreview = searchParams.get('from') === 'admin'
  const backHref = isAdminPreview ? '/admin?tab=producers' : '/producers'
  const backLabel = isAdminPreview ? 'Retour aux candidatures' : 'Retour aux producteurs'
  const [producer, setProducer] = useState<ProducerProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeTab, setActiveTab] = useState<'beats' | 'auctions' | 'reviews' | 'about'>('beats')
  const [playingId, setPlayingId] = useState<string | null>(null)

  useEffect(() => {
    async function loadProducer() {
      try {
        const res = await fetch(`/api/producers/${producerId}`)
        const data = await res.json()

        if (!res.ok) {
          setError(data.error || 'Producteur non trouve')
          return
        }

        setProducer(data)
      } catch {
        setError('Erreur de connexion')
      } finally {
        setLoading(false)
      }
    }

    loadProducer()
  }, [producerId])

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center">
        <Loader2 size={40} className="animate-spin text-red-500" />
      </div>
    )
  }

  if (error || !producer) {
    return (
      <div className="min-h-screen bg-[#0a0a0a]">
        <Header />
        <main className="max-w-lg mx-auto px-4 py-20 text-center">
          <Music size={48} className="text-gray-700 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-white mb-2">Producteur non trouve</h1>
          <p className="text-gray-400 mb-6">{error}</p>
          <Link href={backHref} className="px-6 py-3 rounded-xl bg-[#111111] border border-[#222222] text-white font-semibold">
            {backLabel}
          </Link>
        </main>
      </div>
    )
  }

  const displayName = producer.displayName || producer.name
  const beatsWithAuctions = producer.beats.filter(b => b.auctions.length > 0)
  const allBeats = producer.beats
  const featuredBeat = beatsWithAuctions.find((beat) => beat.status === 'ACTIVE' && Boolean(beat.audioUrl))
    ?? allBeats.find((beat) => beat.status === 'ACTIVE' && Boolean(beat.audioUrl))

  const renderStars = (rating: number) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        size={14}
        className={i < Math.round(rating) ? 'text-yellow-400' : 'text-gray-700'}
        fill={i < Math.round(rating) ? '#facc15' : 'none'}
      />
    ))
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Header />

      <main className="max-w-5xl mx-auto px-4 py-8">
        <Breadcrumbs items={[
          {
            label: isAdminPreview ? 'Candidatures' : 'Producteurs',
            href: backHref,
          },
          { label: producer.displayName || producer.name }
        ]} />

        <Link
          href={backHref}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-2 text-sm font-semibold text-gray-300 transition hover:border-red-500/30 hover:bg-red-500/[0.07] hover:text-white"
        >
          <ArrowLeft size={15} />
          {backLabel}
        </Link>

        {isAdminPreview && producer.producerStatus !== 'APPROVED' && (
          <div className="mb-4 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-3 text-sm text-amber-100">
            <strong>Aperçu administrateur :</strong> cette candidature est actuellement{' '}
            {producer.producerStatus === 'REJECTED'
              ? 'refusée'
              : producer.producerStatus === 'SUSPENDED'
                ? 'suspendue'
                : 'en attente de validation'}.
          </div>
        )}

        {/* Profile Header */}
        <div className="bg-[#111111] border border-[#222222] rounded-2xl overflow-hidden mb-6">
          {/* Banner */}
          <div className="h-32 bg-gradient-to-r from-red-950/60 via-[#111111] to-[#171212]" />

          <div className="px-6 pb-6 -mt-12">
            <div className="flex flex-col md:flex-row md:items-end gap-4">
              {/* Avatar */}
              <div className="w-24 h-24 rounded-2xl bg-red-950 flex items-center justify-center text-3xl font-black text-white border-4 border-[#111111] shadow-xl overflow-hidden">
                {producer.avatar ? (
                  <Image src={producer.avatar} alt={displayName} width={96} height={96} className="w-full h-full rounded-2xl object-cover" />
                ) : (
                  displayName[0].toUpperCase()
                )}
              </div>

              {/* Info */}
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h1 className="text-2xl font-black text-white">{displayName}</h1>
                  {producer.producerStatus === 'APPROVED' && (
                    <Shield size={18} className="text-red-500" />
                  )}
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="flex items-center gap-1">
                    {producer.rating > 0 && renderStars(producer.rating)}
                    <span className="text-xs text-gray-400">
                      {producer.rating > 0 ? `${producer.rating.toFixed(1)} / 5` : 'Pas encore d’avis'}
                    </span>
                  </div>
                  <span className="text-xs text-gray-600">|</span>
                  <span className="text-xs text-gray-400 flex items-center gap-1">
                    <Calendar size={11} /> Membre depuis {memberSince(producer.stats.memberSince)}
                  </span>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/messages?to=${producer.id}`}
                  className="px-5 py-2.5 rounded-xl font-bold text-sm text-black flex items-center gap-2 transition-transform hover:scale-105"
                  style={{ background: 'linear-gradient(135deg, #e11d48 0%, #ff0033 100%)' }}
                >
                  <MessageCircle size={16} /> Contacter
                </Link>
                <FollowButton producerId={producer.id} size="md" />
                <ShareButton url={`/producer/${producer.id}`} title={`${displayName} - Producteur sur 318 LEGAACY`} description={`Découvre les beats de ${displayName} sur 318 LEGAACY Marketplace`} />
                <ReportButton type="USER" targetUserId={producer.id} />
              </div>
            </div>

            {/* Bio */}
            {(producer.producerBio || producer.bio) && (
              <p className="text-sm text-gray-400 mt-4 max-w-2xl leading-relaxed">
                {producer.producerBio || producer.bio}
              </p>
            )}
          </div>
        </div>

        {featuredBeat && (
          <section aria-label="Beat à la une" className="mb-6 rounded-2xl border border-red-500/25 bg-[#171212] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-red-300">À la une</p>
                <Link href={`/beat/${featuredBeat.id}`} className="mt-1 block text-lg font-bold text-white hover:text-red-300">
                  {featuredBeat.title}
                </Link>
                <p className="mt-1 text-xs text-gray-400">{featuredBeat.genre} · {featuredBeat.bpm} BPM</p>
              </div>
              <button
                type="button"
                aria-pressed={playingId === featuredBeat.id}
                onClick={() => setPlayingId((id) => id === featuredBeat.id ? null : featuredBeat.id)}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-500"
              >
                {playingId === featuredBeat.id ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />}
                {playingId === featuredBeat.id ? 'Arrêter l’écoute' : 'Écouter le beat'}
              </button>
            </div>
            {playingId === featuredBeat.id && (
              <div className="mt-4">
                <AudioPlayer
                  src={featuredBeat.audioUrl}
                  isPlaying={true}
                  onPlayToggle={() => setPlayingId(null)}
                />
              </div>
            )}
          </section>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[
            { label: 'Beats affichés', value: allBeats.length, icon: Disc, color: 'text-red-500 bg-red-500/10' },
            { label: 'Écoutes', value: producer.stats.totalPlays.toLocaleString(), icon: Headphones, color: 'text-blue-400 bg-blue-500/10' },
            { label: 'Abonnés', value: producer.stats.totalFollowers, icon: Users, color: 'text-purple-400 bg-purple-500/10' },
          ].map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="bg-[#111111] border border-[#222222] rounded-xl p-4">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-2 ${color}`}>
                <Icon size={18} />
              </div>
              <div className="text-xl font-extrabold text-white">{value}</div>
              <div className="text-[11px] text-gray-500">{label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6 border-b border-[#222222] pb-2">
          {[
            { id: 'beats' as const, label: 'Beats', icon: Music, count: allBeats.length },
            { id: 'auctions' as const, label: 'Enchères actives', icon: Gavel, count: beatsWithAuctions.length },
            { id: 'reviews' as const, label: 'Avis', icon: Star },
            { id: 'about' as const, label: 'À propos', icon: Users },
          ].map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              aria-pressed={activeTab === id}
              onClick={() => {
                setActiveTab(id)
                if (playingId !== featuredBeat?.id) setPlayingId(null)
              }}
              className={`flex items-center gap-1.5 px-2.5 sm:px-4 py-2 rounded-t-lg text-sm font-semibold transition ${
                activeTab === id
                  ? 'text-red-500 bg-red-500/10 border-b-2 border-red-500'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <Icon size={14} /> {label}
              {count !== undefined && (
                <span className="text-[10px] bg-white/5 px-1.5 py-0.5 rounded-full">{count}</span>
              )}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === 'beats' && (
          <div className="space-y-3">
            {allBeats.length > 0 ? (
              allBeats.map((beat) => {
                const auction = beat.auctions[0]
                const isPlaying = playingId === beat.id

                return (
                  <div
                    key={beat.id}
                    className="bg-[#111111] border border-[#222222] rounded-xl p-4 hover:bg-white/[0.02] transition"
                  >
                    <div className="flex items-center gap-4">
                      {/* Play button */}
                      <button
                        type="button"
                        aria-label={`${isPlaying ? 'Arrêter' : 'Écouter'} : ${beat.title}`}
                        aria-pressed={isPlaying}
                        disabled={!beat.audioUrl}
                        onClick={() => setPlayingId(isPlaying ? null : beat.id)}
                        className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center flex-shrink-0 hover:bg-red-500/20 transition"
                      >
                        {isPlaying ? (
                          <Pause size={20} className="text-red-500" aria-hidden="true" />
                        ) : (
                          <Play size={20} className="text-red-500 ml-0.5" />
                        )}
                      </button>

                      {/* Beat info */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-white truncate">
                          {beat.status === 'ACTIVE' ? (
                            <Link href={`/beat/${beat.id}`} className="hover:text-[#fb7185] transition">
                              {beat.title}
                            </Link>
                          ) : (
                            beat.title
                          )}
                        </h3>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[10px] text-gray-500 bg-white/5 rounded px-1.5 py-0.5">{beat.genre}</span>
                          <span className="text-[10px] text-gray-500">{beat.bpm} BPM</span>
                          {beat.key && <span className="text-[10px] text-gray-500">{beat.key}</span>}
                          {beat.mood && <span className="text-[10px] text-gray-500">{beat.mood}</span>}
                        </div>
                      </div>

                      {/* Stats */}
                      <div className="hidden sm:flex items-center gap-4 text-xs text-gray-500">
                        <span className="flex items-center gap-1"><Play size={11} /> {beat.plays >= 20 ? beat.plays.toLocaleString() : '—'}</span>
                        <LikeButton beatId={beat.id} initialCount={beat._count.likes} size="sm" />
                      </div>

                      {/* Auction CTA */}
                      {auction ? (
                        <Link
                          href={`/auction/${auction.id}`}
                          className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white"
                          style={{ background: 'linear-gradient(135deg, #e11d48 0%, #ff0033 100%)' }}
                        >
                          <Gavel size={12} /> {auction.currentBid}&euro;
                        </Link>
                      ) : (
                        <span className="text-[10px] text-gray-600 px-3 py-1.5 rounded-lg bg-white/5">
                          Pas d'enchère
                        </span>
                      )}
                    </div>

                    {/* Audio Player */}
                    {isPlaying && beat.id !== featuredBeat?.id && (
                      <div className="mt-3 pt-3 border-t border-[#222222]">
                        <AudioPlayer
                          src={beat.audioUrl}
                          isPlaying={true}
                          onPlayToggle={() => setPlayingId(null)}
                        />
                      </div>
                    )}
                  </div>
                )
              })
            ) : (
              <div className="text-center py-16">
                <Music size={40} className="text-gray-700 mx-auto mb-3" />
                <p className="text-gray-400">Aucun beat public pour le moment</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'auctions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {beatsWithAuctions.length > 0 ? (
              beatsWithAuctions.map((beat) => {
                const auction = beat.auctions[0]
                return (
                  <Link
                    key={auction.id}
                    href={`/auction/${auction.id}`}
                    className="bg-[#111111] border border-[#222222] rounded-xl p-5 hover:border-red-500/30 transition group"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#1a0a2e] to-[#16213e] flex items-center justify-center flex-shrink-0">
                        <Music size={20} className="text-white/60" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-bold text-white truncate group-hover:text-red-500 transition">{beat.title}</h3>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] text-gray-500">{beat.genre}</span>
                          <span className="text-[10px] text-gray-500">{beat.bpm} BPM</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[10px] text-gray-500 mb-0.5">Enchère actuelle</div>
                        <div className="text-lg font-extrabold text-red-500">{auction.currentBid}&euro;</div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-gray-500 mb-0.5">{auction.totalBids} enchères</div>
                        <div className="flex items-center gap-1 text-xs text-gray-400">
                          <Clock size={11} />
                          <CountdownTimer endTime={auction.endTime} size="sm" showIcon={false} />
                        </div>
                      </div>
                    </div>
                  </Link>
                )
              })
            ) : (
              <div className="col-span-2 text-center py-16">
                <Gavel size={40} className="text-gray-700 mx-auto mb-3" />
                <p className="text-gray-400">Aucune enchère active</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'reviews' && (
          <ReviewSection producerId={producer.id} producerName={displayName} />
        )}

        {activeTab === 'about' && (
          <div className="bg-[#111111] border border-[#222222] rounded-xl p-6">
            <h3 className="text-lg font-bold text-white mb-4">À propos de {displayName}</h3>

            {(producer.producerBio || producer.bio) ? (
              <p className="text-sm text-gray-400 leading-relaxed mb-6">
                {producer.producerBio || producer.bio}
              </p>
            ) : (
              <p className="text-sm text-gray-500 italic mb-6">
                Ce producteur n'a pas encore ajouté de bio.
              </p>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="bg-white/[0.02] rounded-xl p-4">
                <BarChart3 size={18} className="text-red-500 mb-2" />
                <div className="text-sm font-bold text-white mb-0.5">Statistiques</div>
                <div className="space-y-1.5 text-xs text-gray-400">
                  <div className="flex justify-between"><span>Beats affichés</span><span className="text-white">{producer.stats.totalBeats}</span></div>
                  <div className="flex justify-between"><span>Enchères actives</span><span className="text-white">{producer.stats.totalAuctions}</span></div>
                  <div className="flex justify-between"><span>Total écoutes</span><span className="text-white">{producer.stats.totalPlays.toLocaleString()}</span></div>
                </div>
              </div>

              <div className="bg-white/[0.02] rounded-xl p-4">
                <Award size={18} className="text-yellow-400 mb-2" />
                <div className="text-sm font-bold text-white mb-0.5">Réputation</div>
                <div className="space-y-1.5 text-xs text-gray-400">
                  <div className="flex justify-between">
                    <span>Note</span>
                    <div className="flex items-center gap-1">
                      {producer.rating > 0 ? renderStars(producer.rating) : 'Pas encore d’avis'}
                    </div>
                  </div>
                  <div className="flex justify-between"><span>Followers</span><span className="text-white">{producer.stats.totalFollowers}</span></div>
                  <div className="flex justify-between"><span>Total likes</span><span className="text-white">{producer.stats.totalLikes}</span></div>
                  <div className="flex justify-between">
                    <span>Statut</span>
                    <span className={producer.producerStatus === 'APPROVED' ? 'text-green-400' : 'text-yellow-400'}>
                      {producer.producerStatus === 'APPROVED' ? 'Vérifié' : 'En attente'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Badges & Level */}
            <div className="mt-6 pt-6 border-t border-[#222222]">
              <h3 className="text-sm font-bold text-white mb-4 flex items-center gap-2">
                <Award size={16} className="text-yellow-400" /> Badges & Niveau
              </h3>
              <BadgeGrid userId={producer.id} />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

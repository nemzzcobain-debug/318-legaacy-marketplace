'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Gavel,
  Users,
  Music,
  Clock,
  ArrowRight,
  Zap,
  Flame,
  Play,
  Pause,
  Disc,
  Award,
  ChevronRight,
  Star,
  UserPlus,
  Timer,
  BadgeCheck,
  CircleDollarSign,
  Smartphone,
  ListMusic,
  Globe,
  Loader2,
  CheckCircle2,
} from 'lucide-react'
import Image from 'next/image'
import Header from '@/components/layout/Header'
import CountdownTimer from '@/components/ui/CountdownTimer'
import { useTranslation } from '@/i18n/LanguageContext'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import { calculateFinalPrice } from '@/lib/auction-price'
import { getLicenseDetails } from '@/lib/licenses'

interface LiveAuction {
  id: string
  currentBid: number
  startPrice: number
  bidIncrement?: number
  totalBids: number
  status: string
  endTime: string
  licenseType: string
  beat: {
    id: string
    title: string
    genre: string
    bpm: number
    key: string | null
    audioUrl: string
    coverImage: string | null
    producer: {
      id: string
      name: string
      displayName: string | null
      avatar: string | null
    }
  }
}

interface FeaturedBeat {
  id: string
  title: string
  genre: string
  bpm: number
  key: string | null
  coverImage: string | null
  audioUrl: string
  directPrice: number | null
  producer: {
    id: string
    name: string
    avatar: string | null
  }
  auction: {
    id: string
    currentBid: number
    startPrice: number
    buyNowPrice: number | null
    status: string
    endTime: string
    totalBids: number
    licenseType: string
  } | null
}

interface HomepageData {
  stats: {
    totalBeats: number
    totalAuctions: number
    totalProducers: number
    totalBids: number
    totalCompleted: number
    totalRevenue: number
  }
  featuredProducers: {
    id: string
    name: string
    avatar: string | null
    bio: string | null
    totalSales: number
    totalBeats: number
    totalFollowers: number
  }[]
  topGenres: { name: string; count: number }[]
  featuredBeats: FeaturedBeat[]
  nouveautesBeats: {
    id: string
    title: string
    genre: string
    bpm: number
    coverImage: string | null
    audioUrl: string
    producer: string
    price: number
  }[]
}

// ─── Floating Particle ───
function FloatingParticles() {
  const particles = [
    { left: 8, top: 18, duration: 12, delay: 0 },
    { left: 21, top: 67, duration: 15, delay: 2 },
    { left: 36, top: 31, duration: 10, delay: 1 },
    { left: 52, top: 74, duration: 17, delay: 4 },
    { left: 66, top: 22, duration: 13, delay: 3 },
    { left: 78, top: 58, duration: 18, delay: 1 },
    { left: 89, top: 34, duration: 11, delay: 5 },
    { left: 95, top: 82, duration: 16, delay: 2 },
  ]

  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none">
      {particles.map((particle, i) => (
        <div
          key={i}
          className="absolute w-1 h-1 rounded-full bg-red-500/20"
          style={{
            left: `${particle.left}%`,
            top: `${particle.top}%`,
            animation: `float-particle ${particle.duration}s ease-in-out infinite`,
            animationDelay: `${particle.delay}s`,
          }}
        />
      ))}
    </div>
  )
}

// ─── Waveform Visual ───
function WaveformVisual({ active }: { active: boolean }) {
  return (
    <div className="flex items-end gap-[2px] h-4">
      {Array.from({ length: 5 }).map((_, i) => (
        <div
          key={i}
          className={`w-[3px] rounded-full transition-all ${active ? 'bg-red-500' : 'bg-gray-700'}`}
          style={{
            height: active ? `${8 + Math.random() * 12}px` : '4px',
            animation: active ? `waveform 0.8s ease-in-out infinite ${i * 0.1}s` : 'none',
          }}
        />
      ))}
    </div>
  )
}

interface QuickBidFormProps {
  auction: LiveAuction
  sessionStatus: 'loading' | 'authenticated' | 'unauthenticated'
  onLogin: () => void
  onBidPlaced: (
    auctionId: string,
    update: { currentBid: number; totalBids: number; endTime?: string }
  ) => void
  onRefresh: (auctionId: string) => Promise<LiveAuction | null>
}

// Formulaire compact utilisé sur l'accueil pour miser sans quitter la page.
function QuickBidForm({
  auction,
  sessionStatus,
  onLogin,
  onBidPlaced,
  onRefresh,
}: QuickBidFormProps) {
  const increment = auction.bidIncrement || 5
  const minimumBid = auction.currentBid + increment
  const [amount, setAmount] = useState(String(minimumBid))
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const submissionRef = useRef(false)

  useEffect(() => {
    setAmount(String(minimumBid))
  }, [minimumBid])

  const prepareBid = () => {
    setError('')
    setSuccess('')

    const parsedAmount = Number.parseFloat(amount)
    if (!Number.isFinite(parsedAmount)) {
      setError('Entre un montant valide.')
      return
    }
    if (parsedAmount < minimumBid) {
      setAmount(String(minimumBid))
      setError(`La mise minimale est de ${minimumBid} EUR.`)
      return
    }

    setConfirming(true)
  }

  const submitBid = async () => {
    const parsedAmount = Number.parseFloat(amount)
    if (!Number.isFinite(parsedAmount) || submissionRef.current) return

    submissionRef.current = true
    setSubmitting(true)
    setError('')
    setSuccess('')

    try {
      const response = await fetch(`/api/auctions/bid?auctionId=${auction.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parsedAmount }),
      })
      const data = await response.json().catch(() => null)

      if (!response.ok) {
        if (response.status === 401) {
          setConfirming(false)
          setError('Ta session a expiré. Reconnecte-toi pour enchérir.')
          return
        }

        if (data?.code === 'BID_TOO_LOW' && Number.isFinite(Number(data.minimumBid))) {
          const newMinimum = Number(data.minimumBid)
          setAmount(String(newMinimum))
          setConfirming(false)
          setError(`Une autre mise vient de passer. Nouveau minimum : ${newMinimum} EUR.`)
          await onRefresh(auction.id)
          return
        }

        if (data?.code === 'AUCTION_CHANGED') {
          const refreshedAuction = await onRefresh(auction.id)
          if (refreshedAuction) {
            setAmount(
              String(refreshedAuction.currentBid + (refreshedAuction.bidIncrement || increment))
            )
          }
          setConfirming(false)
          setError("L'enchère vient d'être mise à jour. Vérifie le nouveau minimum.")
          return
        }

        setConfirming(false)
        setError(data?.error || "Impossible de placer l'enchère.")
        return
      }

      const confirmedAmount = Number(data?.auction?.currentBid ?? parsedAmount)
      const confirmedBidCount = Number(data?.auction?.totalBids ?? auction.totalBids + 1)

      onBidPlaced(auction.id, {
        currentBid: confirmedAmount,
        totalBids: confirmedBidCount,
        endTime: data?.auction?.endTime,
      })
      setAmount(String(confirmedAmount + increment))
      setConfirming(false)
      setSuccess(`Mise de ${parsedAmount} EUR enregistrée !`)
      setTimeout(() => setSuccess(''), 5000)
    } catch {
      // En cas de coupure après l'envoi, on relit l'enchère avant d'afficher
      // une erreur afin d'éviter qu'un utilisateur mise deux fois.
      const refreshedAuction = await onRefresh(auction.id)
      if (refreshedAuction?.currentBid === parsedAmount) {
        setAmount(
          String(refreshedAuction.currentBid + (refreshedAuction.bidIncrement || increment))
        )
        setConfirming(false)
        setSuccess(`Mise de ${parsedAmount} EUR enregistrée !`)
        setTimeout(() => setSuccess(''), 5000)
      } else {
        setConfirming(false)
        setError("La réponse n'a pas pu être confirmée. Vérifie le prix avant de réessayer.")
      }
    } finally {
      submissionRef.current = false
      setSubmitting(false)
    }
  }

  if (sessionStatus === 'loading') {
    return (
      <div
        data-quick-bid
        className="mt-4 flex h-11 items-center justify-center rounded-xl border border-white/5 bg-black/20 lg:mt-0 lg:w-[300px]"
      >
        <Loader2 size={15} className="animate-spin text-gray-600" />
      </div>
    )
  }

  if (sessionStatus !== 'authenticated') {
    return (
      <button
        data-quick-bid
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onLogin()
        }}
        className="mt-4 w-full rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3 text-xs font-black text-red-400 transition hover:bg-red-500/10 lg:mt-0 lg:w-[300px]"
      >
        Se connecter pour enchérir
      </button>
    )
  }

  return (
    <div
      data-quick-bid
      onClick={(event) => event.stopPropagation()}
      className="mt-4 rounded-2xl border border-white/[0.08] bg-black/25 p-3 lg:mt-0 lg:w-[300px]"
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[9px] font-black uppercase tracking-[0.14em] text-gray-600">
          Mise rapide
        </span>
        <span className="text-[10px] font-bold text-gray-500">Min. {minimumBid} EUR</span>
      </div>

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            type="number"
            inputMode="decimal"
            min={minimumBid}
            step={increment}
            value={amount}
            onChange={(event) => {
              setAmount(event.target.value)
              setConfirming(false)
              setError('')
            }}
            aria-label={`Montant de la mise pour ${auction.beat.title}`}
            className="h-11 w-full rounded-xl border border-white/10 bg-[#09090c] px-3 pr-10 text-sm font-black text-white outline-none transition focus:border-red-500/50 focus:ring-2 focus:ring-red-500/10"
          />
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-600">
            EUR
          </span>
        </div>
        <button
          type="button"
          onClick={prepareBid}
          disabled={submitting}
          className="h-11 shrink-0 rounded-xl bg-gradient-to-r from-[#f20d46] to-[#c70b35] px-4 text-xs font-black text-white shadow-lg shadow-red-950/20 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Enchérir
        </button>
      </div>

      {amount.trim() && Number.isFinite(Number(amount)) && Number(amount) >= minimumBid && (
        <p className="mt-2 text-xs font-semibold text-gray-300">
          À payer si tu gagnes :{' '}
          {calculateFinalPrice(Number(amount), auction.licenseType).toLocaleString('fr-FR', {
            style: 'currency',
            currency: 'EUR',
          })}
          {' · '}
          {getLicenseDetails(auction.licenseType).label}
        </p>
      )}

      {confirming && (
        <div className="mt-2 rounded-xl border border-red-500/20 bg-red-500/[0.07] p-2.5">
          <p className="text-center text-[11px] font-bold text-gray-300">
            Confirmer la mise de base de <span className="text-white">{amount} EUR</span> ?
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={submitting}
              className="rounded-lg border border-white/10 px-2 py-2 text-[10px] font-bold text-gray-500 transition hover:text-white"
            >
              Modifier
            </button>
            <button
              type="button"
              onClick={submitBid}
              disabled={submitting}
              className="flex items-center justify-center gap-1.5 rounded-lg bg-red-500 px-2 py-2 text-[10px] font-black text-white transition hover:bg-red-400 disabled:opacity-60"
            >
              {submitting ? <Loader2 size={12} className="animate-spin" /> : <Gavel size={12} />}
              Confirmer
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-[10px] font-semibold leading-4 text-red-400">{error}</p>}
      {success && (
        <p className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-emerald-400">
          <CheckCircle2 size={12} />
          {success}
        </p>
      )}
    </div>
  )
}

export default function Home() {
  const router = useRouter()
  const { status: sessionStatus } = useSession()
  const [auctions, setAuctions] = useState<LiveAuction[]>([])
  const [homepage, setHomepage] = useState<HomepageData | null>(null)
  const [loading, setLoading] = useState(true)
  const [auctionsError, setAuctionsError] = useState(false)
  const { playingId, togglePlay } = usePublicPreview()
  const { t, locale } = useTranslation()

  const fetchLiveAuctions = useCallback(async () => {
    const response = await fetch('/api/auctions?status=active&limit=6&sort=most_bids')
    if (!response.ok) throw new Error('Impossible de charger les enchères')
    const data = await response.json()
    const nextAuctions: LiveAuction[] = Array.isArray(data.auctions) ? data.auctions : []
    setAuctions(nextAuctions)
    setAuctionsError(false)
    return nextAuctions
  }, [])

  const refreshAuction = useCallback(
    async (auctionId: string) => {
      try {
        const nextAuctions = await fetchLiveAuctions()
        return nextAuctions.find((auction) => auction.id === auctionId) || null
      } catch {
        return null
      }
    },
    [fetchLiveAuctions]
  )

  const updateAuctionAfterBid = useCallback(
    (auctionId: string, update: { currentBid: number; totalBids: number; endTime?: string }) => {
      setAuctions((currentAuctions) =>
        currentAuctions.map((auction) =>
          auction.id === auctionId
            ? {
                ...auction,
                currentBid: update.currentBid,
                totalBids: update.totalBids,
                endTime: update.endTime || auction.endTime,
              }
            : auction
        )
      )
    },
    []
  )

  useEffect(() => {
    void fetchLiveAuctions()
      .catch(() => setAuctionsError(true))
      .finally(() => setLoading(false))
    void fetch('/api/homepage')
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (data?.stats) setHomepage(data)
      })
      .catch(() => {})
  }, [fetchLiveAuctions])

  const heroAuction = auctions[0]
  const directBeats = homepage?.nouveautesBeats ?? []
  const formatPrice = (amount: number) =>
    new Intl.NumberFormat(locale === 'fr' ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
    }).format(amount)

  const licenseColors: Record<string, string> = {
    EXCLUSIVE: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
    PREMIUM: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    BASIC: 'bg-red-500/20 text-red-400 border-red-500/30',
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a]">
      <Header />
      {/* Audio via Web Audio API — pas d'element <audio> nécessaire */}

      <main id="main-content" className="home-render-optimized">
        <section className="relative border-b border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-10 sm:px-6 sm:py-16">
          <div className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16">
            <div className="min-w-0">
              <div className="mb-5 flex items-center gap-3">
                <Image
                  src="/logo-318-marketplace.png"
                  width={52}
                  height={52}
                  priority
                  alt=""
                  className="rounded-full"
                />
                <p className="text-[11px] font-bold uppercase tracking-[0.23em] text-[var(--text-secondary)]">
                  {t('hero.auctionHouse')}
                </p>
              </div>
              <h1 className="text-[clamp(2.35rem,6.1vw,4.6rem)] font-black leading-[0.98] tracking-[-0.065em] text-[var(--text-primary)]">
                {t('hero.title1')} {t('hero.title2')}
                <br />
                {t('hero.title3')} {t('hero.title4')}
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
                {t('hero.editorialSubtitle')}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <Link
                  href="/marketplace"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#c91731] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#a91228]"
                >
                  {t('hero.cta')} <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  href="/producers"
                  className="inline-flex min-h-11 items-center rounded-lg border border-[var(--border-primary)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                >
                  {t('hero.meetProducers')}
                </Link>
              </div>
            </div>

            <div className="relative grid overflow-hidden rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-5 sm:p-7">
              <div className="flex items-center justify-between gap-4 border-b border-[var(--border-primary)] pb-4">
                <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-[var(--text-secondary)]">
                  {t('hero.auctionRoom')}
                </span>
                {heroAuction && (
                  <span className="text-xs font-bold text-[#e9304d]">{t('liveAuctions.live')}</span>
                )}
              </div>
              {heroAuction ? (
                <>
                  <div className="flex min-w-0 items-center gap-4 py-5">
                    <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)]">
                      {heroAuction.beat.coverImage ? (
                        <Image
                          src={heroAuction.beat.coverImage}
                          alt=""
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      ) : (
                        <Disc
                          className="text-[var(--text-secondary)]"
                          size={27}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium text-[var(--text-secondary)]">
                        {heroAuction.beat.genre} · {heroAuction.beat.bpm} BPM
                      </p>
                      <h2 className="mt-1 truncate text-2xl font-black tracking-tight">
                        {heroAuction.beat.title}
                      </h2>
                      <Link
                        href={`/producer/${heroAuction.beat.producer.id}`}
                        className="block truncate text-sm text-[var(--text-secondary)] hover:underline"
                      >
                        {heroAuction.beat.producer.displayName || heroAuction.beat.producer.name}
                      </Link>
                    </div>
                  </div>
                  <dl className="grid grid-cols-2 gap-3 border-y border-[var(--border-primary)] py-3 text-sm">
                    <div>
                      <dt className="text-xs text-[var(--text-secondary)]">{t('hero.bidBase')}</dt>
                      <dd className="mt-0.5 font-bold tabular-nums text-[#e9304d]">
                        {formatPrice(heroAuction.currentBid || heroAuction.startPrice)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs text-[var(--text-secondary)]">{t('hero.closes')}</dt>
                      <dd className="mt-0.5 font-semibold">
                        <time dateTime={heroAuction.endTime}>
                          {new Intl.DateTimeFormat(locale === 'fr' ? 'fr-FR' : 'en-GB', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                            timeZone: 'Europe/Paris',
                          }).format(new Date(heroAuction.endTime))}
                        </time>
                      </dd>
                    </div>
                  </dl>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {heroAuction.beat.audioUrl && (
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--bg-secondary)] px-3 text-sm font-bold hover:underline"
                        onClick={() =>
                          togglePlay(
                            heroAuction.beat.id,
                            heroAuction.beat.audioUrl,
                            heroAuction.beat.title,
                            heroAuction.beat.producer.displayName || heroAuction.beat.producer.name
                          )
                        }
                      >
                        {playingId === heroAuction.beat.id ? (
                          <Pause size={16} aria-hidden="true" />
                        ) : (
                          <Play size={16} aria-hidden="true" />
                        )}
                        {t(playingId === heroAuction.beat.id ? 'preview.pause' : 'preview.listen')}
                      </button>
                    )}
                    <Link
                      href={`/auction/${heroAuction.id}`}
                      className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold hover:underline"
                    >
                      {t('hero.viewLot')} <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                  </div>
                </>
              ) : (
                <div className="py-6 sm:py-8">
                  <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-primary)] text-[var(--text-secondary)]">
                    <Gavel size={19} aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-black tracking-tight sm:text-2xl">
                    {t(
                      loading
                        ? 'hero.loadingRoom'
                        : auctionsError
                          ? 'hero.roomUnavailable'
                          : 'hero.waitingTitle'
                    )}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {t(loading || auctionsError ? 'hero.roomInfo' : 'hero.waitingBody')}
                  </p>
                  <Link
                    href="/faq"
                    className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold hover:underline"
                  >
                    {t('hero.rules')} <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* ═══════════ LIVE AUCTIONS ═══════════ */}
        {auctions.length > 0 && (
          <section className="px-4 py-12 md:py-16">
            <div className="max-w-6xl mx-auto">
              <div className="flex items-center justify-between mb-6 md:mb-10">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
                    </span>
                    <span className="text-sm font-bold text-red-500 uppercase tracking-wider">
                      {t('liveAuctions.live')}
                    </span>
                  </div>
                  <h2 className="text-3xl md:text-4xl font-black text-white">
                    {t('liveAuctions.title')}
                  </h2>
                </div>
                <Link
                  href="/marketplace"
                  className="text-sm font-bold text-gray-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                >
                  {t('liveAuctions.viewAll')} <ArrowRight size={14} />
                </Link>
              </div>

              <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0d0d10] shadow-2xl shadow-black/30">
                <div className="hidden grid-cols-[76px_minmax(180px,1fr)_105px_95px_135px_300px] items-center gap-4 border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-[9px] font-black uppercase tracking-[0.15em] text-gray-600 lg:grid">
                  <span>Lot</span>
                  <span>Instrumentale</span>
                  <span>Prix actuel</span>
                  <span>Mises</span>
                  <span>Fin de vente</span>
                  <span>Votre enchère</span>
                </div>

                {auctions.map((auction, index) => (
                  <div
                    key={auction.id}
                    onClick={(e) => {
                      // Les contrôles de lecture et de mise restent utilisables
                      // sans ouvrir automatiquement la page détaillée.
                      if ((e.target as HTMLElement).closest('[data-play-btn], [data-quick-bid]')) {
                        return
                      }
                      router.push(`/auction/${auction.id}`)
                    }}
                    className="group relative cursor-pointer border-b border-white/[0.07] p-4 transition duration-300 last:border-b-0 hover:bg-white/[0.025] lg:grid lg:grid-cols-[76px_minmax(180px,1fr)_105px_95px_135px_300px] lg:items-center lg:gap-4"
                  >
                    <div className="flex gap-3 lg:contents">
                      {/* Cover du lot */}
                      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#1a0a2e] via-[#111] to-[#0a0a1a] lg:h-[76px] lg:w-[76px]">
                        {auction.beat.coverImage && (
                          <Image
                            src={auction.beat.coverImage}
                            alt={auction.beat.title}
                            fill
                            sizes="76px"
                            className="absolute inset-0 object-cover opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
                          />
                        )}
                        <div className="absolute inset-0 bg-black/20" />
                        <span className="absolute left-2 top-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[8px] font-black text-gray-300 backdrop-blur">
                          #{String(index + 1).padStart(2, '0')}
                        </span>
                        <button
                          data-play-btn
                          type="button"
                          disabled={!auction.beat.audioUrl}
                          onClick={(e) => {
                            e.stopPropagation()
                            togglePlay(
                              auction.beat.id,
                              auction.beat.audioUrl,
                              auction.beat.title,
                              auction.beat.producer.displayName || auction.beat.producer.name
                            )
                          }}
                          aria-label={
                            playingId === auction.beat.id
                              ? `Mettre ${auction.beat.title} en pause`
                              : `Écouter ${auction.beat.title}`
                          }
                          className="absolute bottom-2 right-2 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white text-black shadow-xl transition hover:scale-105"
                        >
                          {playingId === auction.beat.id ? (
                            <Pause size={14} fill="currentColor" />
                          ) : (
                            <Play size={14} className="ml-0.5" fill="currentColor" />
                          )}
                        </button>
                      </div>

                      {/* Informations principales */}
                      <div className="min-w-0 self-center">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate text-base font-black text-white transition group-hover:text-red-400">
                            {auction.beat.title}
                          </h3>
                          <WaveformVisual active={playingId === auction.beat.id} />
                        </div>
                        <p className="mt-1 truncate text-xs font-medium text-gray-500">
                          {auction.beat.producer.displayName || auction.beat.producer.name}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-gray-500">
                            {auction.beat.genre}
                          </span>
                          <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-gray-500">
                            {auction.beat.bpm} BPM
                          </span>
                          {auction.beat.key && (
                            <span className="hidden rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-gray-500 sm:inline-flex">
                              {auction.beat.key}
                            </span>
                          )}
                          <span
                            className={`rounded-full border px-2 py-1 text-[9px] font-black ${licenseColors[auction.licenseType] || licenseColors.BASIC}`}
                          >
                            Licence {getLicenseDetails(auction.licenseType).label}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[9px] font-semibold text-gray-600">
                          {getLicenseDetails(auction.licenseType).shortDescription}
                        </p>
                      </div>
                    </div>

                    {/* Chiffres de la vente */}
                    <div className="mt-4 grid grid-cols-3 rounded-2xl border border-white/[0.06] bg-black/20 p-3 lg:contents">
                      <div>
                        <span className="text-[8px] font-black uppercase tracking-wider text-gray-600 lg:hidden">
                          Prix actuel
                        </span>
                        <div className="mt-0.5 text-xl font-black text-white lg:mt-0">
                          {auction.currentBid}
                          <span className="ml-0.5 text-xs text-red-400">€</span>
                        </div>
                        <span className="text-[9px] text-gray-600">
                          Départ {auction.startPrice}€
                        </span>
                      </div>

                      <div className="border-l border-white/[0.06] pl-3 lg:border-0 lg:pl-0">
                        <span className="text-[8px] font-black uppercase tracking-wider text-gray-600 lg:hidden">
                          Mises
                        </span>
                        <div className="mt-1 flex items-center gap-1 text-sm font-black text-gray-300 lg:mt-0">
                          <Gavel size={13} className="text-red-400" />
                          {auction.totalBids}
                        </div>
                        <span className="text-[9px] text-gray-600">enchères placées</span>
                      </div>

                      <div className="border-l border-white/[0.06] pl-3 lg:border-0 lg:pl-0">
                        <span className="text-[8px] font-black uppercase tracking-wider text-gray-600 lg:hidden">
                          Fin
                        </span>
                        <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-red-500/15 bg-red-500/[0.07] px-2.5 py-1 text-[10px] font-black text-red-300 lg:mt-0">
                          <Timer size={11} className="text-red-400" />
                          <CountdownTimer endTime={auction.endTime} size="sm" showIcon={false} />
                        </div>
                      </div>
                    </div>

                    <QuickBidForm
                      auction={auction}
                      sessionStatus={sessionStatus}
                      onLogin={() => router.push('/login?callbackUrl=%2F')}
                      onBidPlaced={updateAuctionAfterBid}
                      onRefresh={refreshAuction}
                    />
                  </div>
                ))}
              </div>

              {auctions.length > 0 && (
                <div className="text-center mt-10">
                  <Link
                    href="/marketplace"
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-sm text-red-400 border border-red-500/20 hover:bg-red-500/5 transition-all hover:border-red-500/40"
                  >
                    {t('liveAuctions.viewAllBtn')} <ChevronRight size={16} />
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        {/* ═══════════ SELECTION EN VEDETTE ═══════════ */}
        {Boolean(homepage?.featuredBeats.length) && (
          <section className="relative overflow-clip border-t border-[#1a1a1a] px-4 py-20">
            {/* Lueur discrète, cohérente avec la salle des ventes */}
            <div className="pointer-events-none absolute left-1/2 top-0 h-[380px] w-[760px] -translate-x-1/2 rounded-full bg-gradient-radial from-[#E50914]/10 via-transparent to-transparent blur-3xl" />

            <div className="reveal relative z-10 mx-auto max-w-6xl">
              {/* Header */}
              <div className="mb-8 max-w-2xl">
                <div className="mb-3 inline-flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.16em] text-[#ff4d5f]">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-[#ff4d5f] shadow-[0_0_12px_rgba(255,77,95,0.8)]" />
                  {t('weeklySelection.badge')}
                </div>
                <h2 className="mb-2 text-3xl font-black text-white md:text-4xl">
                  {t('weeklySelection.title')}
                </h2>
                <p className="max-w-xl text-sm leading-relaxed text-gray-500">
                  {t('weeklySelection.subtitle')}
                </p>
              </div>

              {/* Featured Beats — admin-selected */}
              {(() => {
                const featured = homepage?.featuredBeats || []

                return (
                  <div className="overflow-hidden rounded-3xl border border-white/[0.08] bg-[#0d0d10] shadow-2xl shadow-black/30">
                    <div className="hidden grid-cols-[76px_minmax(180px,1fr)_105px_95px_135px_180px] items-center gap-4 border-b border-white/[0.08] bg-white/[0.025] px-4 py-3 text-[9px] font-black uppercase tracking-[0.15em] text-gray-600 lg:grid">
                      <span>Sélection</span>
                      <span>Instrumentale</span>
                      <span>Prix</span>
                      <span>Offre</span>
                      <span>Disponibilité</span>
                      <span>Action</span>
                    </div>

                    {featured.map((currentBeat, beatIndex) => {
                      const auction = currentBeat.auction
                      const actionHref = auction
                        ? `/auction/${auction.id}`
                        : currentBeat.directPrice
                          ? `/nouveautes?beat=${currentBeat.id}`
                          : `/producer/${currentBeat.producer.id}`

                      return (
                        <div
                          key={currentBeat.id}
                          className="group relative border-b border-white/[0.07] p-4 transition duration-300 last:border-b-0 hover:bg-white/[0.025] lg:grid lg:grid-cols-[76px_minmax(180px,1fr)_105px_95px_135px_180px] lg:items-center lg:gap-4"
                        >
                          <div className="flex gap-3 lg:contents">
                            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-[#1a0a2e] via-[#111] to-[#0a0a1a] lg:h-[76px] lg:w-[76px]">
                              <Link
                                href={actionHref}
                                aria-label={`Voir les détails de ${currentBeat.title}`}
                                className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-400"
                              >
                                {currentBeat.coverImage && (
                                  <Image
                                    src={currentBeat.coverImage}
                                    alt={currentBeat.title}
                                    fill
                                    sizes="76px"
                                    className="absolute inset-0 object-cover opacity-75 transition duration-500 group-hover:scale-105 group-hover:opacity-90"
                                  />
                                )}
                                <div className="absolute inset-0 bg-black/20" />
                                <span className="absolute left-2 top-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[8px] font-black text-gray-300 backdrop-blur">
                                  #{String(beatIndex + 1).padStart(2, '0')}
                                </span>
                              </Link>
                              <button
                                type="button"
                                onClick={() =>
                                  togglePlay(
                                    currentBeat.id,
                                    currentBeat.audioUrl,
                                    currentBeat.title,
                                    currentBeat.producer.name
                                  )
                                }
                                aria-label={
                                  playingId === currentBeat.id
                                    ? `Mettre ${currentBeat.title} en pause`
                                    : `Écouter ${currentBeat.title}`
                                }
                                className="absolute bottom-2 right-2 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white text-black shadow-xl transition hover:scale-105"
                              >
                                {playingId === currentBeat.id ? (
                                  <Pause size={14} fill="currentColor" />
                                ) : (
                                  <Play size={14} className="ml-0.5" fill="currentColor" />
                                )}
                              </button>
                            </div>

                            <div className="min-w-0 self-center">
                              <div className="flex items-center gap-2">
                                <Link
                                  href={actionHref}
                                  className="truncate rounded text-base font-black text-white transition hover:text-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                >
                                  {currentBeat.title}
                                </Link>
                                <WaveformVisual active={playingId === currentBeat.id} />
                              </div>
                              <Link
                                href={`/producer/${currentBeat.producer.id}`}
                                className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate rounded text-xs font-semibold text-gray-400 underline decoration-transparent underline-offset-4 transition hover:text-white hover:decoration-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                aria-label={`Voir le profil de ${currentBeat.producer.name}`}
                              >
                                <span className="truncate">{currentBeat.producer.name}</span>
                                <BadgeCheck size={12} className="shrink-0 text-red-400" />
                              </Link>
                              <Link
                                href={actionHref}
                                className="mt-2 flex flex-wrap items-center gap-1.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                                aria-label={`Voir les informations de ${currentBeat.title}`}
                              >
                                <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-gray-500">
                                  {currentBeat.genre}
                                </span>
                                <span className="rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-gray-500">
                                  {currentBeat.bpm} BPM
                                </span>
                                {currentBeat.key && (
                                  <span className="hidden rounded-full border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[9px] font-bold text-gray-500 sm:inline-flex">
                                    {currentBeat.key}
                                  </span>
                                )}
                                {auction && (
                                  <span
                                    className={`rounded-full border px-2 py-1 text-[9px] font-black ${licenseColors[auction.licenseType] || licenseColors.BASIC}`}
                                  >
                                    Licence {getLicenseDetails(auction.licenseType).label}
                                  </span>
                                )}
                              </Link>
                              {auction && (
                                <p className="mt-1.5 text-[9px] font-semibold text-gray-600">
                                  {getLicenseDetails(auction.licenseType).shortDescription}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 grid grid-cols-3 rounded-2xl border border-white/[0.06] bg-black/20 p-3 lg:contents">
                            <div>
                              <span className="text-[8px] font-black uppercase tracking-wider text-gray-600 lg:hidden">
                                Prix
                              </span>
                              {auction ? (
                                <>
                                  <div className="mt-0.5 text-xl font-black text-white lg:mt-0">
                                    {auction.currentBid}
                                    <span className="ml-0.5 text-xs text-red-400">€</span>
                                  </div>
                                  <span className="text-[9px] text-gray-600">
                                    Départ {auction.startPrice}€
                                  </span>
                                </>
                              ) : (
                                <>
                                  <div className="mt-0.5 text-xl font-black text-white lg:mt-0">
                                    {currentBeat.directPrice ? `${currentBeat.directPrice}€` : '—'}
                                  </div>
                                  <span className="text-[9px] text-gray-600">
                                    {currentBeat.directPrice ? 'Achat direct' : 'En attente'}
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="border-l border-white/[0.06] pl-3 lg:border-0 lg:pl-0">
                              <span className="text-[8px] font-black uppercase tracking-wider text-gray-600 lg:hidden">
                                Offre
                              </span>
                              {auction ? (
                                <>
                                  <div className="mt-1 flex items-center gap-1 text-sm font-black text-gray-300 lg:mt-0">
                                    <Gavel size={13} className="text-red-400" />
                                    {auction.totalBids}
                                  </div>
                                  <span className="text-[9px] text-gray-600">enchères</span>
                                </>
                              ) : (
                                <>
                                  <div className="mt-1 flex items-center gap-1 text-sm font-black text-gray-300 lg:mt-0">
                                    <Music size={13} className="text-red-400" />
                                    {currentBeat.directPrice ? 'Direct' : 'À venir'}
                                  </div>
                                  <span className="text-[9px] text-gray-600">
                                    {currentBeat.directPrice ? 'prix fixe' : 'sélection'}
                                  </span>
                                </>
                              )}
                            </div>

                            <div className="border-l border-white/[0.06] pl-3 lg:border-0 lg:pl-0">
                              <span className="text-[8px] font-black uppercase tracking-wider text-gray-600 lg:hidden">
                                Disponibilité
                              </span>
                              {auction ? (
                                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-red-500/15 bg-red-500/[0.07] px-2.5 py-1 text-[10px] font-black text-red-300 lg:mt-0">
                                  <Timer size={11} className="text-red-400" />
                                  <CountdownTimer
                                    endTime={auction.endTime}
                                    size="sm"
                                    showIcon={false}
                                  />
                                </div>
                              ) : currentBeat.directPrice ? (
                                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/15 bg-emerald-500/[0.07] px-2.5 py-1 text-[10px] font-black text-emerald-300 lg:mt-0">
                                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                  Disponible
                                </div>
                              ) : (
                                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[10px] font-black text-gray-400 lg:mt-0">
                                  <Clock size={11} />
                                  Sélectionné
                                </div>
                              )}
                            </div>
                          </div>

                          <Link
                            href={actionHref}
                            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f43f5e] to-[#dc2626] px-4 py-3 text-center text-xs font-extrabold text-white shadow-lg shadow-red-950/20 transition-all hover:brightness-110 lg:mt-0"
                          >
                            {auction
                              ? 'Placer mon enchère'
                              : currentBeat.directPrice
                                ? 'Acheter ce beat'
                                : 'Voir le beatmaker'}
                            <ArrowRight size={15} />
                          </Link>
                        </div>
                      )
                    })}
                  </div>
                )
              })()}

              {(homepage?.featuredBeats || []).length > 0 && (
                <div className="mt-8 text-center">
                  <Link
                    href="/selection-semaine"
                    className="inline-flex items-center gap-2 rounded-xl border border-red-500/25 bg-red-500/[0.06] px-6 py-3 text-sm font-bold text-red-300 transition hover:border-red-500/50 hover:bg-red-500/10 hover:text-white"
                  >
                    Voir tous les beats de la semaine
                    <ArrowRight size={16} />
                  </Link>
                </div>
              )}
            </div>
          </section>
        )}

        {directBeats.length > 0 && (
          <section
            aria-labelledby="direct-heading"
            className="border-t border-[var(--border-primary)] px-4 py-12 sm:px-6"
          >
            <div className="mx-auto max-w-6xl">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
                <h2 id="direct-heading" className="text-2xl font-black">
                  {t('nav.directBuy')}
                </h2>
                <Link
                  href="/nouveautes"
                  className="inline-flex items-center gap-2 text-sm font-semibold hover:underline"
                >
                  {t('liveAuctions.viewAll')} <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {directBeats.map((beat) => (
                  <li
                    key={beat.id}
                    className="flex items-center gap-3 rounded-xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-3"
                  >
                    {beat.audioUrl && (
                      <button
                        type="button"
                        aria-label={`${t(playingId === beat.id ? 'preview.pause' : 'preview.listen')} : ${beat.title}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-primary)]"
                        onClick={() =>
                          togglePlay(beat.id, beat.audioUrl, beat.title, beat.producer)
                        }
                      >
                        {playingId === beat.id ? (
                          <Pause size={17} aria-hidden="true" />
                        ) : (
                          <Play size={17} aria-hidden="true" />
                        )}
                      </button>
                    )}
                    <Link href={`/nouveautes?beat=${beat.id}`} className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{beat.title}</span>
                      <span className="block truncate text-xs text-[var(--text-secondary)]">
                        {beat.producer} · {beat.genre}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ═══════════ FEATURED PRODUCERS ═══════════ */}
        {homepage && homepage.featuredProducers.length > 0 && (
          <section className="px-4 py-24 border-t border-[#1a1a1a] relative overflow-clip">
            <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gradient-radial from-purple-900/10 via-transparent to-transparent rounded-full blur-3xl pointer-events-none" />

            <div className="reveal max-w-6xl mx-auto relative z-10">
              <div className="flex items-center justify-between mb-10">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Star size={14} className="text-yellow-400" />
                    <span className="text-sm font-bold text-yellow-400/80 uppercase tracking-wider">
                      {t('featuredProducers.badge')}
                    </span>
                  </div>
                  <h2 className="text-3xl md:text-4xl font-black text-white">
                    {t('featuredProducers.title')}
                  </h2>
                </div>
                <Link
                  href="/producers"
                  className="text-sm font-bold text-gray-400 hover:text-red-500 flex items-center gap-1 transition-colors"
                >
                  {t('featuredProducers.viewAll')} <ArrowRight size={14} />
                </Link>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                {homepage.featuredProducers.map((producer, i) => (
                  <Link
                    key={producer.id}
                    href={`/producer/${producer.id}`}
                    className="group bg-[#111] border border-[#222] rounded-2xl p-5 text-center hover:border-red-500/30 transition-all hover:-translate-y-2 duration-300"
                  >
                    <div className="relative w-16 h-16 mx-auto mb-3">
                      <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#667eea] to-[#764ba2] flex items-center justify-center text-2xl font-black text-white group-hover:scale-110 transition-transform duration-300 shadow-lg overflow-hidden">
                        {producer.avatar ? (
                          <Image
                            src={producer.avatar}
                            alt={producer.name}
                            width={64}
                            height={64}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          producer.name[0].toUpperCase()
                        )}
                      </div>
                      {i < 3 && (
                        <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-yellow-500 flex items-center justify-center">
                          <Award size={10} className="text-black" />
                        </div>
                      )}
                    </div>

                    <h3 className="text-sm font-extrabold text-white truncate group-hover:text-red-400 transition-colors">
                      {producer.name}
                    </h3>
                    <div className="flex items-center justify-center gap-1 mt-1">
                      <BadgeCheck size={12} className="text-red-500" />
                      <span className="text-[10px] text-gray-500">
                        {t('featuredProducers.verified')}
                      </span>
                    </div>
                    {producer.totalBeats > 0 && (
                      <div className="flex items-center justify-center gap-3 mt-3 text-[10px] text-gray-500">
                        <span className="flex items-center gap-0.5">
                          <Disc size={9} /> {producer.totalBeats}
                        </span>
                      </div>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ═══════════ HOW IT WORKS ═══════════ */}
        <section className="px-4 py-24 border-t border-[#1a1a1a]">
          <div className="reveal max-w-5xl mx-auto">
            <div className="text-center mb-14">
              <h2 className="text-3xl md:text-4xl font-black text-white mb-3">
                {t('howItWorks.title')}
              </h2>
              <p className="text-gray-500 max-w-lg mx-auto">{t('howItWorks.subtitle')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  step: '01',
                  icon: <UserPlus size={24} />,
                  title: t('howItWorks.step1Title'),
                  desc: t('howItWorks.step1Desc'),
                  href: '/marketplace',
                },
                {
                  step: '02',
                  icon: <Gavel size={24} />,
                  title: t('howItWorks.step2Title'),
                  desc: t('howItWorks.step2Desc'),
                  href: '/marketplace',
                },
                {
                  step: '03',
                  icon: <Music size={24} />,
                  title: t('howItWorks.step3Title'),
                  desc: t('howItWorks.step3Desc'),
                  href: '/faq',
                },
              ].map((item) => (
                <Link
                  key={item.step}
                  href={item.href}
                  className="relative group bg-[#111] rounded-2xl border border-[#222] p-7 hover:border-red-500/20 transition-all hover:-translate-y-1 duration-300 cursor-pointer"
                >
                  <span className="text-6xl font-black text-red-500/[0.07] absolute top-4 right-5 select-none">
                    {item.step}
                  </span>
                  <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center text-red-500 mb-5 group-hover:scale-110 transition-transform">
                    {item.icon}
                  </div>
                  <h3 className="text-lg font-extrabold text-white mb-2 group-hover:text-red-400 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                  <div className="mt-4 flex items-center gap-1 text-xs font-bold text-red-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    En savoir plus <ArrowRight size={12} />
                  </div>
                </Link>
              ))}
            </div>

            {/* Step connectors */}
            <div className="hidden md:flex justify-center mt-8 gap-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-red-500/30 border border-red-500/20" />
                  {i < 2 && (
                    <div className="w-16 h-[2px] bg-gradient-to-r from-red-500/20 to-red-500/5" />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══════════ WHY 318 LEGAACY ═══════════ */}
        <section className="px-4 py-24 border-t border-[#1a1a1a] relative overflow-clip">
          <div className="absolute top-20 left-0 w-[300px] h-[300px] bg-gradient-radial from-red-900/5 via-transparent to-transparent rounded-full blur-3xl pointer-events-none" />

          <div className="reveal max-w-5xl mx-auto relative z-10">
            <div className="text-center mb-14">
              <h2 className="text-3xl md:text-4xl font-black text-white mb-3">
                {t('why318.title')}
              </h2>
              <p className="text-gray-500 max-w-lg mx-auto">{t('why318.subtitle')}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {[
                {
                  icon: <BadgeCheck size={22} />,
                  title: t('why318.verifiedProducers'),
                  desc: t('why318.verifiedProducersDesc'),
                  color: 'bg-blue-500/10 text-blue-400',
                  href: '/producers',
                },
                {
                  icon: <Timer size={22} />,
                  title: t('why318.antiSnipe'),
                  desc: t('why318.antiSnipeDesc'),
                  color: 'bg-orange-500/10 text-orange-400',
                  href: '/marketplace',
                },
                {
                  icon: <Zap size={22} />,
                  title: t('why318.realtime'),
                  desc: t('why318.realtimeDesc'),
                  color: 'bg-purple-500/10 text-purple-400',
                  href: '/marketplace',
                },
                {
                  icon: <CircleDollarSign size={22} />,
                  title: t('why318.securePayment'),
                  desc: t('why318.securePaymentDesc'),
                  color: 'bg-green-500/10 text-green-400',
                  href: '/register',
                },
                {
                  icon: <Smartphone size={22} />,
                  title: t('why318.mobileApp'),
                  desc: t('why318.mobileAppDesc'),
                  color: 'bg-cyan-500/10 text-cyan-400',
                  href: '/register',
                },
                {
                  icon: <ListMusic size={22} />,
                  title: t('why318.playlists'),
                  desc: t('why318.playlistsDesc'),
                  color: 'bg-pink-500/10 text-pink-400',
                  href: '/playlists',
                },
              ].map((item, i) => (
                <div
                  key={i}
                  onClick={() => router.push(item.href)}
                  className="flex gap-4 bg-[#111] rounded-2xl border border-[#222] p-5 hover:border-red-500/20 transition-all hover:-translate-y-0.5 duration-300 group cursor-pointer"
                >
                  <div
                    className={`w-11 h-11 rounded-xl ${item.color} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}
                  >
                    {item.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="text-base font-extrabold text-white mb-1 group-hover:text-red-400 transition-colors">
                      {item.title}
                    </h3>
                    <p className="text-sm text-gray-500 leading-relaxed">{item.desc}</p>
                  </div>
                  <ChevronRight
                    size={16}
                    className="text-gray-700 group-hover:text-red-500 transition-colors shrink-0 self-center"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ═══════════ CTA FINAL ═══════════ */}
        <section className="px-4 py-24 border-t border-[#1a1a1a] relative overflow-clip">
          <div className="absolute inset-0 bg-gradient-to-t from-red-900/8 via-transparent to-transparent pointer-events-none" />
          <FloatingParticles />

          <div className="reveal max-w-3xl mx-auto text-center relative z-10">
            <div className="inline-flex items-center gap-2 bg-red-500/10 border border-red-500/20 rounded-full px-4 py-1.5 text-xs font-bold text-red-400 mb-6">
              <Flame size={12} /> {t('ctaFinal.badge')}
            </div>
            <h2 className="text-3xl md:text-5xl font-black text-white mb-5">
              {t('ctaFinal.title')}
            </h2>
            <p className="text-gray-400 mb-10 text-lg max-w-xl mx-auto">{t('ctaFinal.subtitle')}</p>
            <div className="flex gap-4 flex-wrap justify-center">
              <Link
                href="/register"
                className="group relative px-8 py-4 rounded-2xl font-extrabold text-white text-lg transition-all hover:scale-105 overflow-hidden"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-red-600 to-red-700 rounded-2xl" />
                <div className="absolute inset-0 bg-gradient-to-r from-red-500 to-red-600 rounded-2xl opacity-0 group-hover:opacity-100 transition-opacity" />
                <span className="relative z-10">{t('ctaFinal.cta')}</span>
              </Link>
              <Link
                href="/marketplace"
                className="px-8 py-4 rounded-2xl font-extrabold text-white text-lg border-2 border-[#2a2a2a] hover:border-red-500/40 transition-all backdrop-blur-sm"
              >
                {t('ctaFinal.ctaSecondary')}
              </Link>
            </div>
          </div>
        </section>

        {/* ═══════════ FOOTER ═══════════ */}
        <footer className="border-t border-[#1a1a1a] px-4 py-14">
          <div className="max-w-5xl mx-auto">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-8 mb-10">
              <div className="flex items-center gap-2.5">
                <Image
                  src="/logo-318-marketplace.png"
                  alt="318 LEGAACY Marketplace"
                  width={72}
                  height={72}
                  className="rounded-lg"
                  style={{
                    maskImage: 'radial-gradient(circle, white 40%, transparent 75%)',
                    WebkitMaskImage: 'radial-gradient(circle, white 40%, transparent 75%)',
                  }}
                />
                <div>
                  <span className="font-extrabold text-base text-white">318 LEGAACY</span>
                  <span className="block text-[9px] text-red-500 -mt-0.5 tracking-[3px] font-semibold">
                    MARKETPLACE
                  </span>
                </div>
              </div>

              <div className="flex gap-8 text-sm">
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                    {t('footer.platform')}
                  </h4>
                  <Link
                    href="/marketplace"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.marketplace')}
                  </Link>
                  <Link
                    href="/producers"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.producers')}
                  </Link>
                  <Link
                    href="/playlists"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.playlists')}
                  </Link>
                </div>
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                    {t('footer.account')}
                  </h4>
                  <Link
                    href="/register"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.register')}
                  </Link>
                  <Link
                    href="/login"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.login')}
                  </Link>
                  <Link
                    href="/profile/edit"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.profile')}
                  </Link>
                </div>
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                    {t('footer.help')}
                  </h4>
                  <Link
                    href="/faq"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.howItWorks')}
                  </Link>
                  <Link
                    href="/stats"
                    className="block text-gray-400 hover:text-white transition-colors"
                  >
                    {t('footer.statistics')}
                  </Link>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#1a1a1a]">
              <div className="flex flex-wrap items-center justify-center gap-4 mb-4 text-xs">
                <Link
                  href="/mentions-legales"
                  className="text-gray-500 hover:text-gray-300 transition-colors"
                >
                  {t('footer.legalNotice')}
                </Link>
                <span className="text-gray-700">|</span>
                <Link href="/cgv" className="text-gray-500 hover:text-gray-300 transition-colors">
                  {t('footer.terms')}
                </Link>
                <span className="text-gray-700">|</span>
                <Link
                  href="/confidentialite"
                  className="text-gray-500 hover:text-gray-300 transition-colors"
                >
                  {t('footer.privacy')}
                </Link>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <p className="text-xs text-gray-600">{t('footer.copyright')}</p>
                <p className="text-xs text-gray-600 flex items-center gap-1">
                  <Globe size={10} /> {t('footer.tagline')}
                </p>
              </div>
            </div>
          </div>
        </footer>
      </main>

      {/* ═══════════ CSS ANIMATIONS ═══════════ */}
      <style jsx global>{`
        @keyframes float-particle {
          0%,
          100% {
            transform: translateY(0) translateX(0);
            opacity: 0.2;
          }
          25% {
            transform: translateY(-30px) translateX(10px);
            opacity: 0.5;
          }
          50% {
            transform: translateY(-60px) translateX(-10px);
            opacity: 0.3;
          }
          75% {
            transform: translateY(-30px) translateX(15px);
            opacity: 0.4;
          }
        }
        @keyframes waveform {
          0%,
          100% {
            height: 4px;
          }
          50% {
            height: 14px;
          }
        }
        @keyframes gradient-x {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }
        .animate-gradient-x {
          animation: gradient-x 3s ease infinite;
        }
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .home-render-optimized > section:not(:first-child),
        .home-render-optimized > footer {
          content-visibility: auto;
          contain-intrinsic-size: auto 720px;
        }
        @media (prefers-reduced-motion: reduce) {
          .home-render-optimized *,
          .home-render-optimized *::before,
          .home-render-optimized *::after {
            scroll-behavior: auto !important;
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
          }
        }
      `}</style>
    </div>
  )
}

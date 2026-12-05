'use client'

import { useState, useEffect, useRef } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import Link from 'next/link'
import Header from '@/components/layout/Header'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import {
  type PublicAudioFormat,
  getLicensedAudioFormats,
  PUBLIC_LICENSE_RIGHTS,
} from '@/lib/public-license-summary'
import {
  Music,
  Play,
  Pause,
  Loader2,
  ShoppingCart,
  AlertCircle,
  Sparkles,
  Crown,
  Star,
  Volume2,
  Clock,
  SlidersHorizontal,
  X,
} from 'lucide-react'

interface Beat {
  id: string
  title: string
  genre: string
  bpm: number
  key: string | null
  mood: string | null
  duration: number | null
  coverImage: string | null
  audioUrl: string | null
  audioFormats: PublicAudioFormat[]
  plays: number
  saleMode: 'AUCTION' | 'LEASING'
  producer: {
    id: string
    name: string
    displayName: string | null
    avatar: string | null
  }
  basePrice: number // Prix de base (startPrice de la dernière enchère)
  licensePrices: Record<'BASIC' | 'PREMIUM' | 'EXCLUSIVE', number | null>
  licenseAvailability: Record<'BASIC' | 'PREMIUM' | 'EXCLUSIVE', boolean>
}

const BPM_PRESETS = [
  { label: 'Lent', range: '60-90', min: 60, max: 90 },
  { label: 'Modéré', range: '90-120', min: 90, max: 120 },
  { label: 'Rapide', range: '120-150', min: 120, max: 150 },
  { label: 'Très rapide', range: '150+', min: 150, max: 999 },
]

const LICENSES = [
  {
    id: 'BASIC',
    name: 'Basic',
    icon: Star,
    color: 'from-gray-500 to-gray-600',
    border: 'border-gray-500',
    bg: 'bg-gray-500/10',
    text: 'text-gray-400',
    multiplier: 1,
  },
  {
    id: 'PREMIUM',
    name: 'Premium',
    icon: Crown,
    color: 'from-[#e11d48] to-[#ff0033]',
    border: 'border-[#e11d48]',
    bg: 'bg-[#e11d48]/10',
    text: 'text-[#e11d48]',
    multiplier: 2.5,
  },
  {
    id: 'EXCLUSIVE',
    name: 'Exclusive',
    icon: Sparkles,
    color: 'from-amber-500 to-orange-600',
    border: 'border-amber-500',
    bg: 'bg-amber-500/10',
    text: 'text-amber-400',
    multiplier: 10,
  },
] as const

interface NouveautesClientProps {
  preselectedBeatId: string | null
}

export default function NouveautesClient({ preselectedBeatId }: NouveautesClientProps) {
  const { data: session } = useSession()
  const router = useRouter()
  const { playingId, togglePlay } = usePublicPreview()
  const beatRefs = useRef<Record<string, HTMLDivElement | null>>({})

  const [beats, setBeats] = useState<Beat[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  // Purchase state
  const [selectedBeat, setSelectedBeat] = useState<string | null>(null)
  const [selectedLicense, setSelectedLicense] = useState<(typeof LICENSES)[number]['id']>('BASIC')
  const [purchasing, setPurchasing] = useState(false)
  const [purchaseError, setPurchaseError] = useState<string | null>(null)

  // Guest checkout state
  const [guestEmail, setGuestEmail] = useState('')
  const [showGuestForm, setShowGuestForm] = useState(false)

  // Filters
  const [bpmPreset, setBpmPreset] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [showFilters, setShowFilters] = useState(false)

  // Filtered beats
  const filteredBeats = beats.filter((beat) => {
    // BPM filter
    if (bpmPreset) {
      const preset = BPM_PRESETS.find((p) => p.label === bpmPreset)
      if (preset && (beat.bpm < preset.min || beat.bpm > preset.max)) return false
    }
    // Key filter
    if (selectedKey && beat.key !== selectedKey) return false
    return true
  })

  // Available keys from current beats (for dynamic filter)
  const availableKeys = [...new Set(beats.flatMap((beat) => (beat.key ? [beat.key] : [])))].sort()
  const playable = filteredBeats.flatMap((beat) =>
    beat.audioUrl
      ? [
          {
            id: beat.id,
            url: beat.audioUrl,
            title: beat.title,
            producer: beat.producer.displayName || beat.producer.name,
          },
        ]
      : []
  )

  const activeFilterCount = (bpmPreset ? 1 : 0) + (selectedKey ? 1 : 0)

  function clearFilters() {
    setBpmPreset(null)
    setSelectedKey(null)
  }

  useEffect(() => {
    fetchNouveautes()
  }, [])

  // Pre-select beat from URL param ?beat=ID
  useEffect(() => {
    if (preselectedBeatId && beats.length > 0) {
      const exists = beats.find((b) => b.id === preselectedBeatId)
      if (exists) {
        setSelectedBeat(preselectedBeatId)
        // Scroll to the beat after a short delay for DOM render
        setTimeout(() => {
          const el = beatRefs.current[preselectedBeatId]
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }
        }, 300)
      }
    }
  }, [preselectedBeatId, beats])

  async function fetchNouveautes() {
    setLoading(true)
    setLoadError(false)
    try {
      const res = await fetch('/api/nouveautes')
      if (!res.ok) throw new Error('Erreur chargement des achats directs')
      const data = await res.json()
      setBeats(data.beats || [])
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  // Purchase
  async function handlePurchase(beatId: string) {
    if (!session?.user) {
      // Mode invité : afficher le formulaire email si pas encore affiché
      if (!showGuestForm) {
        setSelectedBeat(beatId)
        setShowGuestForm(true)
        return
      }
      // Vérifier que l'email est rempli
      if (!guestEmail || !guestEmail.includes('@')) {
        setPurchaseError('Entre un email valide pour continuer')
        return
      }
    }

    setPurchasing(true)
    setPurchaseError(null)

    try {
      const bodyPayload: any = { licenseType: selectedLicense }
      if (!session?.user && guestEmail) {
        bodyPayload.guestEmail = guestEmail
      }

      const res = await fetch(`/api/beats/${beatId}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      })

      const data = await res.json()

      if (!res.ok) {
        setPurchaseError(data.error || "Erreur lors de l'achat")
        return
      }

      // SECURITY FIX: Stocker le clientSecret en sessionStorage (pas dans l'URL)
      sessionStorage.setItem(`checkout_cs_${beatId}`, data.clientSecret)
      router.push(
        `/checkout/beat/${beatId}?pi=${data.paymentIntentId}&license=${selectedLicense}&price=${data.finalPrice}&title=${encodeURIComponent(data.beatTitle)}`
      )
    } catch {
      setPurchaseError('Erreur de connexion')
    } finally {
      setPurchasing(false)
      setShowGuestForm(false)
      setGuestEmail('')
    }
  }

  function formatDuration(seconds: number | null) {
    if (!seconds) return '--:--'
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const currentLicenseInfo = LICENSES.find((l) => l.id === selectedLicense)!
  const selectedBeatData = beats.find((beat) => beat.id === selectedBeat)

  function getLicensePrice(beat: Beat, license: (typeof LICENSES)[number]) {
    const configuredPrice = beat.licensePrices[license.id as keyof Beat['licensePrices']]
    return configuredPrice ?? Math.round(beat.basePrice * license.multiplier * 100) / 100
  }

  useEffect(() => {
    if (!selectedBeatData) return

    const currentAvailable =
      selectedBeatData.licenseAvailability[selectedLicense as keyof Beat['licenseAvailability']]
    if (currentAvailable) return

    const firstAvailable = LICENSES.find(
      (license) =>
        selectedBeatData.licenseAvailability[license.id as keyof Beat['licenseAvailability']]
    )
    if (firstAvailable) setSelectedLicense(firstAvailable.id)
  }, [selectedBeatData, selectedLicense])

  return (
    <div className="min-h-screen pb-32">
      <Header />
      <div className="mx-auto max-w-6xl px-4 pb-4 pt-5 sm:pt-8">
        <h1 className="text-3xl font-black tracking-tight text-white sm:text-4xl lg:text-5xl">
          Beats en achat direct
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400 sm:text-base">
          Écoute les beats disponibles sans enchère et consulte les licences proposées pour chacun.
        </p>
      </div>

      {/* Filter Bar */}
      {!loading && !loadError && beats.length > 0 && (
        <div className="max-w-6xl mx-auto px-4 mt-4">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Toggle filters button */}
            <button
              aria-expanded={showFilters}
              aria-controls="direct-filters"
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition-all ${
                activeFilterCount > 0
                  ? 'border-[#e11d48] text-[#e11d48] bg-[#e11d48]/10'
                  : 'border-[#1e1e2e] text-gray-400 hover:text-white hover:border-[#333]'
              }`}
            >
              <SlidersHorizontal size={14} />
              Filtres
              {activeFilterCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-[#e11d48] text-white text-[10px] flex items-center justify-center font-bold">
                  {activeFilterCount}
                </span>
              )}
            </button>

            {/* Active filter pills */}
            {bpmPreset && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e1e2e] text-xs font-semibold text-white">
                {bpmPreset} ({BPM_PRESETS.find((p) => p.label === bpmPreset)?.range})
                <button
                  aria-label="Retirer le BPM"
                  onClick={() => setBpmPreset(null)}
                  className="hover:text-red-400 transition"
                >
                  <X size={12} />
                </button>
              </span>
            )}
            {selectedKey && (
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1e1e2e] text-xs font-semibold text-white">
                Tonalité: {selectedKey}
                <button
                  aria-label="Retirer la tonalité"
                  onClick={() => setSelectedKey(null)}
                  className="hover:text-red-400 transition"
                >
                  <X size={12} />
                </button>
              </span>
            )}
            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="text-xs text-gray-500 hover:text-red-400 underline underline-offset-2 transition"
              >
                Effacer tout
              </button>
            )}
          </div>

          {/* Expanded Filters Panel */}
          {showFilters && (
            <div
              id="direct-filters"
              className="mt-3 p-4 rounded-2xl bg-[#13131a] border border-[#1e1e2e] space-y-4"
            >
              {/* BPM */}
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  BPM
                </h4>
                <div className="flex flex-wrap gap-2">
                  {BPM_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      aria-pressed={bpmPreset === preset.label}
                      onClick={() => setBpmPreset(bpmPreset === preset.label ? null : preset.label)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                        bpmPreset === preset.label
                          ? 'border-[#e11d48] text-[#e11d48] bg-[#e11d48]/10'
                          : 'border-[#1e1e2e] text-gray-500 hover:text-white hover:border-[#333]'
                      }`}
                    >
                      {preset.label} <span className="text-gray-600 ml-1">{preset.range}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tonalite / Key */}
              {availableKeys.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                    Tonalité
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {availableKeys.map((k) => (
                      <button
                        key={k}
                        aria-pressed={selectedKey === k}
                        onClick={() => setSelectedKey(selectedKey === k ? null : k)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                          selectedKey === k
                            ? 'border-[#e11d48] text-[#e11d48] bg-[#e11d48]/10'
                            : 'border-[#1e1e2e] text-gray-500 hover:text-white hover:border-[#333]'
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mx-auto max-w-6xl px-4 pt-3">
        {loading ? (
          <div role="status" className="flex items-center justify-center gap-3 py-16 text-zinc-400">
            <Loader2 className="animate-spin text-red-500" size={20} aria-hidden="true" />
            Chargement des beats…
          </div>
        ) : loadError ? (
          <div
            role="alert"
            className="rounded-3xl border border-white/10 bg-white/[0.02] px-5 py-12 text-center sm:py-16"
          >
            <AlertCircle size={26} className="mx-auto mb-4 text-zinc-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-white">
              Impossible de charger les achats directs
            </h2>
            <p className="mt-1 text-sm text-zinc-400">Réessaie dans un instant.</p>
            <button
              onClick={fetchNouveautes}
              className="mt-5 min-h-11 rounded-xl border border-white/20 px-4 text-sm font-bold text-white hover:bg-white/10"
            >
              Réessayer
            </button>
          </div>
        ) : filteredBeats.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/[0.02] px-5 py-12 text-center sm:py-16">
            {beats.length > 0 ? (
              <SlidersHorizontal
                size={26}
                className="mx-auto mb-4 text-zinc-400"
                aria-hidden="true"
              />
            ) : (
              <Music size={26} className="mx-auto mb-4 text-zinc-400" aria-hidden="true" />
            )}
            <h2 className="text-lg font-bold text-white">
              {beats.length > 0
                ? 'Aucun beat ne correspond à tes filtres'
                : 'Pas de beat en achat direct pour le moment'}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-400">
              {beats.length > 0
                ? 'Ajuste le BPM ou la tonalité, ou réaffiche tous les beats.'
                : 'En attendant les prochaines mises en vente, découvre les beatmakers vérifiés par 318 LEGAACY.'}
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {beats.length > 0 ? (
                <button
                  onClick={clearFilters}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 px-4 text-sm font-bold text-white hover:bg-white/10"
                >
                  Effacer les filtres
                </button>
              ) : (
                <>
                  <Link
                    href="/producers"
                    className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-bold text-zinc-950 hover:bg-zinc-200"
                  >
                    Découvrir les beatmakers
                  </Link>
                  <Link
                    href="/marketplace"
                    className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-4 text-sm font-bold text-white hover:bg-white/10"
                  >
                    Voir les enchères
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
            {/* Beat List - Left Side */}
            <div className="lg:col-span-2 space-y-2">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-gray-400 uppercase tracking-wider">
                  {filteredBeats.length} beat{filteredBeats.length > 1 ? 's' : ''} disponible
                  {filteredBeats.length > 1 ? 's' : ''}
                  {activeFilterCount > 0 && beats.length !== filteredBeats.length && (
                    <span className="text-gray-600 font-normal ml-1">(sur {beats.length})</span>
                  )}
                </h2>
              </div>

              {filteredBeats.map((beat) => {
                const isPlaying = playingId === beat.id
                const producer = beat.producer.displayName || beat.producer.name
                return (
                  <div
                    key={beat.id}
                    ref={(el) => {
                      beatRefs.current[beat.id] = el
                    }}
                    className={`group flex items-center gap-3 p-3 rounded-xl border transition-all cursor-pointer ${
                      selectedBeat === beat.id
                        ? 'border-[#e11d48] bg-[#e11d48]/5'
                        : isPlaying
                          ? 'border-[#1e1e2e] bg-white/[0.02]'
                          : 'border-transparent hover:border-[#1e1e2e] hover:bg-white/[0.01]'
                    }`}
                    onClick={() => setSelectedBeat(selectedBeat === beat.id ? null : beat.id)}
                  >
                    {/* Play Button / Cover */}
                    <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg">
                      {beat.coverImage ? (
                        <Image
                          src={beat.coverImage}
                          alt=""
                          fill
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-zinc-900">
                          <Music size={16} className="text-zinc-400" aria-hidden="true" />
                        </div>
                      )}
                      {beat.audioUrl && (
                        <button
                          type="button"
                          aria-label={
                            isPlaying ? `Mettre ${beat.title} en pause` : `Écouter ${beat.title}`
                          }
                          onClick={(event) => {
                            event.stopPropagation()
                            if (beat.audioUrl)
                              togglePlay(beat.id, beat.audioUrl, beat.title, producer, playable)
                          }}
                          className="absolute inset-0 flex items-center justify-center bg-black/55 text-white focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white group-hover:bg-black/70"
                        >
                          {isPlaying ? <Pause size={16} /> : <Play size={16} className="ml-0.5" />}
                        </button>
                      )}
                    </div>

                    {/* Beat Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={`Voir les licences de ${beat.title}`}
                          aria-expanded={selectedBeat === beat.id}
                          aria-controls="direct-licenses"
                          className="truncate text-left text-sm font-bold text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-red-400"
                          onClick={(event) => {
                            event.stopPropagation()
                            setSelectedBeat(selectedBeat === beat.id ? null : beat.id)
                          }}
                        >
                          {beat.title}
                        </button>
                        {beat.saleMode === 'LEASING' && (
                          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-400">
                            Leasing
                          </span>
                        )}
                        {isPlaying && (
                          <Volume2 size={12} className="text-[#e11d48] shrink-0 animate-pulse" />
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Link
                          href={`/producer/${beat.producer.id}`}
                          className="hover:text-white transition"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {beat.producer.displayName || beat.producer.name}
                        </Link>
                        <span>&bull;</span>
                        <span>{beat.genre}</span>
                        <span>&bull;</span>
                        <span>{beat.bpm} BPM</span>
                        {beat.key && (
                          <>
                            <span>&bull;</span>
                            <span>{beat.key}</span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Duration */}
                    <div className="hidden sm:flex items-center gap-1 text-xs text-gray-600">
                      <Clock size={12} />
                      {formatDuration(beat.duration)}
                    </div>

                    {/* Price */}
                    <div className="text-right shrink-0">
                      <div className="text-sm font-bold text-white">{beat.basePrice} EUR</div>
                      <div className="text-[10px] text-gray-600">à partir de</div>
                    </div>
                  </div>
                )
              })}
            </div>

            {/* License Selector - Right Side */}
            <div className="lg:col-span-1">
              <div className="sticky top-4 space-y-4">
                {/* License Cards */}
                <div
                  id="direct-licenses"
                  className="bg-[#13131a] border border-[#1e1e2e] rounded-2xl p-5"
                >
                  <h3 className="text-sm font-bold text-white mb-4">Choisis ta licence</h3>

                  <div className="space-y-3">
                    {LICENSES.map((license) => {
                      const Icon = license.icon
                      const isSelected = selectedLicense === license.id
                      const price = selectedBeatData
                        ? getLicensePrice(selectedBeatData, license)
                        : null
                      const isAvailable = selectedBeatData
                        ? selectedBeatData.licenseAvailability[
                            license.id as keyof Beat['licenseAvailability']
                          ]
                        : true
                      const audioFormats = selectedBeatData
                        ? getLicensedAudioFormats(selectedBeatData.audioFormats ?? [], license.id)
                        : []
                      const isConfigured = selectedBeatData
                        ? selectedBeatData.licensePrices[
                            license.id as keyof Beat['licensePrices']
                          ] !== null
                        : false

                      return (
                        <button
                          key={license.id}
                          onClick={() => setSelectedLicense(license.id)}
                          aria-pressed={isSelected}
                          disabled={!isAvailable}
                          className={`w-full p-4 rounded-xl border text-left transition-all ${
                            !isAvailable
                              ? 'cursor-not-allowed border-[#1e1e2e] opacity-40'
                              : isSelected
                                ? `${license.border} ${license.bg}`
                                : 'border-[#1e1e2e] hover:border-[#2e2e3e]'
                          }`}
                        >
                          <div className="flex items-center gap-3 mb-2">
                            <div
                              className={`w-8 h-8 rounded-lg bg-gradient-to-br ${license.color} flex items-center justify-center`}
                            >
                              <Icon size={14} className="text-white" />
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center justify-between">
                                <span
                                  className={`text-sm font-bold ${isSelected ? 'text-white' : 'text-gray-300'}`}
                                >
                                  {license.name}
                                </span>
                                {isAvailable && price !== null ? (
                                  <span className={`text-sm font-bold ${license.text}`}>
                                    {price} EUR
                                  </span>
                                ) : selectedBeatData ? (
                                  <span className="text-[10px] font-bold text-gray-500">
                                    Indisponible
                                  </span>
                                ) : null}
                              </div>
                              <span className="text-[10px] text-gray-500">
                                {isAvailable && selectedBeatData
                                  ? isConfigured
                                    ? 'Prix fixé par le beatmaker'
                                    : 'Tarif standard'
                                  : null}
                              </span>
                            </div>
                          </div>
                          <div className="ml-11 space-y-1 text-[11px] leading-4 text-zinc-400">
                            {isAvailable && audioFormats.length > 0 && (
                              <p className="font-semibold text-zinc-300">
                                {audioFormats.join(' + ')}
                              </p>
                            )}
                            <p>{PUBLIC_LICENSE_RIGHTS[license.id]}</p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Buy Button */}
                {selectedBeat && (
                  <div className="bg-[#13131a] border border-[#1e1e2e] rounded-2xl p-5">
                    {(() => {
                      const beatData = beats.find((b) => b.id === selectedBeat)
                      if (!beatData) return null
                      const finalPrice = getLicensePrice(beatData, currentLicenseInfo)
                      const licenseAvailable =
                        beatData.licenseAvailability[
                          currentLicenseInfo.id as keyof Beat['licenseAvailability']
                        ]

                      return (
                        <>
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                              {beatData.coverImage ? (
                                <Image
                                  src={beatData.coverImage}
                                  alt=""
                                  width={40}
                                  height={40}
                                  className="object-cover w-full h-full"
                                />
                              ) : (
                                <div className="w-full h-full bg-[#1a1a2e] flex items-center justify-center">
                                  <Music size={14} className="text-gray-600" />
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-white truncate">
                                {beatData.title}
                              </div>
                              <div className="text-xs text-gray-500">
                                {beatData.producer.displayName || beatData.producer.name}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between mb-1 text-xs text-gray-400">
                            <span>Licence {currentLicenseInfo.name}</span>
                            <span>{finalPrice} EUR</span>
                          </div>
                          <div className="border-t border-[#1e1e2e] my-3" />
                          <div className="mb-3 rounded-xl border border-red-500/20 bg-red-500/[0.06] p-3 text-[10px] leading-4 text-gray-400">
                            318 LEGAACY perçoit 5 % de la seule part des revenus nets d&apos;édition
                            revenant au producteur/compositeur. Les parts de l&apos;artiste et des
                            autres auteurs ne sont pas touchées.
                          </div>
                          <div className="flex items-center justify-between mb-4">
                            <span className="text-sm font-bold text-white">Total</span>
                            <span className="text-lg font-black text-white">{finalPrice} EUR</span>
                          </div>

                          {purchaseError && (
                            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-500/10 border border-red-500/30 mb-3">
                              <AlertCircle size={14} className="text-red-400 shrink-0" />
                              <span className="text-xs text-red-400">{purchaseError}</span>
                            </div>
                          )}

                          {/* Formulaire email invité */}
                          {!session?.user && showGuestForm && selectedBeat && (
                            <div className="mb-3 p-3 rounded-xl bg-[#1a1a2e] border border-[#2e2e4e]">
                              <p className="text-xs text-gray-400 mb-2">
                                Entre ton email pour acheter en tant qu&apos;invité :
                              </p>
                              <input
                                type="email"
                                value={guestEmail}
                                onChange={(e) => setGuestEmail(e.target.value)}
                                placeholder="ton@email.com"
                                className="w-full px-3 py-2 rounded-lg bg-[#0a0a0f] border border-[#2e2e4e] text-white text-sm placeholder:text-gray-600 focus:outline-none focus:border-[#e11d48] mb-2"
                              />
                              <p className="text-[10px] text-gray-500">
                                Un compte sera cree automatiquement. Tu recevras ton beat par email.
                              </p>
                            </div>
                          )}

                          <button
                            onClick={() => handlePurchase(selectedBeat)}
                            disabled={purchasing || !licenseAvailable}
                            className="w-full py-3 rounded-xl font-bold text-sm text-black flex items-center justify-center gap-2 transition disabled:opacity-50"
                            style={{
                              background: 'linear-gradient(135deg, #e11d48 0%, #ff0033 100%)',
                            }}
                          >
                            {purchasing ? (
                              <>
                                <Loader2 size={16} className="animate-spin" /> Traitement...
                              </>
                            ) : !licenseAvailable ? (
                              <>Licence indisponible</>
                            ) : !session?.user && !showGuestForm ? (
                              <>
                                <ShoppingCart size={16} /> Acheter en tant qu&apos;invite -{' '}
                                {finalPrice} EUR
                              </>
                            ) : (
                              <>
                                <ShoppingCart size={16} /> Acheter - {finalPrice} EUR
                              </>
                            )}
                          </button>
                        </>
                      )
                    })()}
                  </div>
                )}

                {!selectedBeat && (
                  <div className="bg-[#13131a] border border-[#1e1e2e] rounded-2xl p-5 text-center">
                    <Music size={24} className="mx-auto mb-2 text-gray-600" />
                    <p className="text-xs text-gray-500">
                      Selectionne un beat pour voir le prix et acheter
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

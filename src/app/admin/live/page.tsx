'use client'

// /admin/live — lancer une enchère courte pendant un TikTok LIVE.

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { loginPath } from '@/lib/login-path'
import { useSession } from 'next-auth/react'

type Candidate = {
  beatId: string
  title: string
  genre: string
  bpm: number
  coverImage: string | null
  producer: string
  eligible: boolean
  reason: string | null
  mode: 'RESCHEDULE' | 'CREATE'
  lastAuction: {
    id: string
    status: string
    totalBids: number
    startPrice: number
    bidIncrement: number
    endTime: string
  } | null
}

type Launched = { auctionId: string; endTime: string; overlayUrl: string; auctionUrl: string }

const DURATIONS = [10, 15, 30]

export default function AdminLivePage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<string | null>(null)
  const [duration, setDuration] = useState(15)
  const [startPrice, setStartPrice] = useState('')
  const [increment, setIncrement] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [launched, setLaunched] = useState<Launched | null>(null)
  const [copied, setCopied] = useState<string | null>(null)

  useEffect(() => {
    if (status === 'unauthenticated') router.push(loginPath())
    if (status === 'authenticated' && session?.user?.role !== 'ADMIN') router.push('/')
  }, [status, session, router])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/live-auctions', { cache: 'no-store' })
      const data = await res.json()
      setCandidates(res.ok ? data.candidates || [] : [])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (status === 'authenticated' && session?.user?.role === 'ADMIN') load()
  }, [status, session, load])

  const current = candidates.find((c) => c.beatId === selected) || null
  const needsPrice = current?.mode === 'CREATE' && !current.lastAuction

  const launch = async () => {
    if (!current) return
    if (
      !window.confirm(
        `Lancer « ${current.title} » en enchère live pendant ${duration} minutes ? Elle démarre immédiatement.`
      )
    )
      return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch('/api/admin/live-auctions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          beatId: current.beatId,
          durationMinutes: duration,
          startPrice: startPrice || undefined,
          bidIncrement: increment || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error || 'Impossible de lancer l’enchère.')
        return
      }
      setLaunched(data)
      setSelected(null)
      setStartPrice('')
      setIncrement('')
      load()
    } catch {
      setError('Erreur réseau, réessaie.')
    } finally {
      setSubmitting(false)
    }
  }

  const copy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(key)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      window.prompt('Copie ce lien :', text)
    }
  }

  if (status !== 'authenticated' || session?.user?.role !== 'ADMIN') {
    return <main className="min-h-screen bg-paper" />
  }

  return (
    <main className="min-h-screen bg-paper px-4 py-10 text-white">
      <div className="mx-auto max-w-4xl">
        <Link href="/admin" className="text-sm text-gray-500 hover:text-white">
          ← Retour à l’admin
        </Link>
        <h1 className="h1 mt-3">Enchères en live (TikTok)</h1>
        <p className="mt-2 max-w-2xl text-sm text-gray-400">
          Choisis un beat, une durée, puis lance. Affiche ensuite l’écran live dans OBS ou TikTok
          LIVE Studio (source navigateur, format vertical). Les spectateurs enchérissent sur le site
          en scannant le QR code.
        </p>

        {launched && (
          <div className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5">
            <div className="font-bold text-emerald-400">Enchère live lancée</div>
            <p className="mt-1 text-sm text-gray-300">
              Fin à{' '}
              {new Date(launched.endTime).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
              .
            </p>
            {[
              { key: 'overlay', label: 'Écran live (fond sombre)', url: launched.overlayUrl },
              {
                key: 'transparent',
                label: 'Écran live (fond transparent, sur la caméra)',
                url: `${launched.overlayUrl}?fond=transparent`,
              },
              {
                key: 'auction',
                label: 'Lien de l’enchère (bio / commentaires)',
                url: launched.auctionUrl,
              },
            ].map((l) => (
              <div key={l.key} className="mt-3 flex flex-wrap items-center gap-2">
                <span className="w-full text-xs text-gray-500 sm:w-64">{l.label}</span>
                <code className="flex-1 truncate rounded-lg bg-black/40 px-3 py-2 text-xs">
                  {l.url}
                </code>
                <button
                  onClick={() => copy(l.url, l.key)}
                  className="rounded-lg bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20"
                >
                  {copied === l.key ? 'Copié' : 'Copier'}
                </button>
                <a
                  href={l.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg bg-white/10 px-3 py-2 text-xs font-bold hover:bg-white/20"
                >
                  Ouvrir
                </a>
              </div>
            ))}
          </div>
        )}

        <section className="mt-8">
          <h2 className="h2">1. Choisis le beat</h2>
          {loading ? (
            <p className="mt-4 text-sm text-gray-500">Chargement…</p>
          ) : candidates.length === 0 ? (
            <p className="mt-4 rounded-xl border border-white/10 bg-white/[0.02] p-5 text-sm text-gray-400">
              Aucun beat en mode enchère n’est en ligne pour l’instant. Valide d’abord des beats
              dans l’admin.
            </p>
          ) : (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {candidates.map((c) => {
                const active = selected === c.beatId
                const liveOpen =
                  c.lastAuction && ['ACTIVE', 'ENDING_SOON'].includes(c.lastAuction.status)
                return (
                  <div
                    key={c.beatId}
                    className={`rounded-xl border p-4 transition ${
                      active ? 'border-ink bg-ink/10' : 'border-white/10 bg-white/[0.02]'
                    } ${c.eligible ? '' : 'opacity-60'}`}
                  >
                    <button
                      disabled={!c.eligible}
                      onClick={() => setSelected(active ? null : c.beatId)}
                      className="flex w-full items-center gap-3 text-left disabled:cursor-not-allowed"
                    >
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-panel2">
                        {c.coverImage && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={c.coverImage} alt="" className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-bold">{c.title}</div>
                        <div className="truncate text-xs text-gray-500">
                          {c.producer} · {c.genre} · {c.bpm} BPM
                        </div>
                        <div className="mt-1 text-xs text-gray-400">
                          {c.reason
                            ? c.reason
                            : c.mode === 'RESCHEDULE'
                              ? `Enchère prévue sans mise · départ ${c.lastAuction?.startPrice} €`
                              : c.lastAuction
                                ? `Nouvelle enchère · départ ${c.lastAuction.startPrice} €`
                                : 'Nouvelle enchère · prix à fixer'}
                        </div>
                      </div>
                    </button>
                    {liveOpen && c.lastAuction && (
                      <a
                        href={`/live/${c.lastAuction.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 inline-block text-xs font-bold text-ink hover:underline"
                      >
                        Ouvrir l’écran live de l’enchère en cours →
                      </a>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {current && (
          <section className="mt-8 rounded-2xl border border-white/10 bg-white/[0.02] p-5">
            <h2 className="h2">2. Durée et prix</h2>
            <div className="mt-4 flex gap-2">
              {DURATIONS.map((d) => (
                <button
                  key={d}
                  onClick={() => setDuration(d)}
                  className={`rounded-xl px-5 py-3 text-sm font-bold ${
                    duration === d
                      ? 'bg-ink text-paper hover:opacity-85'
                      : 'bg-white/10 text-gray-300 hover:bg-white/20'
                  }`}
                >
                  {d} min
                </button>
              ))}
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm text-gray-400">
                Prix de départ (€){needsPrice ? ' — obligatoire' : ' — facultatif'}
                <input
                  type="number"
                  min={1}
                  inputMode="decimal"
                  value={startPrice}
                  onChange={(e) => setStartPrice(e.target.value)}
                  placeholder={
                    current.lastAuction ? String(current.lastAuction.startPrice) : 'ex. 50'
                  }
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white"
                />
              </label>
              <label className="text-sm text-gray-400">
                Pas d’enchère (€) — facultatif
                <input
                  type="number"
                  min={1}
                  inputMode="decimal"
                  value={increment}
                  onChange={(e) => setIncrement(e.target.value)}
                  placeholder={current.lastAuction ? String(current.lastAuction.bidIncrement) : '5'}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-white"
                />
              </label>
            </div>
            <p className="mt-3 text-xs text-gray-500">
              Sans saisie, on garde les prix fixés par le beatmaker. Le beatmaker est prévenu par
              une notification.
            </p>
            {error && <p className="mt-3 text-sm text-red-400">{error}</p>}
            <button
              onClick={launch}
              disabled={submitting || (needsPrice && !startPrice)}
              className="mt-5 rounded-2xl px-6 py-3 font-bold disabled:opacity-50 bg-ink text-paper hover:opacity-85"
            >
              {submitting ? 'Lancement…' : `Lancer en live (${duration} min)`}
            </button>
          </section>
        )}
      </div>
    </main>
  )
}

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { LiveSnapshot } from '@/lib/live-auction'

const POLL_MS = 2000
const BANNER_MS = 4500

function formatEuro(value: number) {
  return `${value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} €`
}

function formatClock(ms: number) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

type Props = {
  initial: LiveSnapshot
  qrSvg: string
  siteLabel: string
  transparent: boolean
}

export default function LiveOverlay({ initial, qrSvg, siteLabel, transparent }: Props) {
  const [snap, setSnap] = useState<LiveSnapshot>(initial)
  // Décalage entre l'horloge du serveur et celle de l'ordinateur du live.
  const [offset, setOffset] = useState(() => Date.parse(initial.serverNow) - Date.now())
  const [now, setNow] = useState(() => Date.now())
  const [banner, setBanner] = useState<{ who: string; amount: number; key: number } | null>(null)
  const [pulseKey, setPulseKey] = useState(0)
  const lastTotal = useRef(initial.totalBids)

  // Fond transparent pour la superposition caméra.
  useEffect(() => {
    if (!transparent) return
    const prevHtml = document.documentElement.style.background
    const prevBody = document.body.style.background
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    return () => {
      document.documentElement.style.background = prevHtml
      document.body.style.background = prevBody
    }
  }, [transparent])

  // Mise à jour toutes les 2 secondes.
  useEffect(() => {
    let alive = true
    let timer: ReturnType<typeof setTimeout>
    const tick = async () => {
      try {
        const res = await fetch(`/api/live/${initial.id}`, { cache: 'no-store' })
        if (res.ok && alive) {
          const next: LiveSnapshot = await res.json()
          setOffset(Date.parse(next.serverNow) - Date.now())
          if (next.totalBids > lastTotal.current) {
            setBanner({
              who: next.lastBidder || 'Quelqu’un',
              amount: next.currentBid,
              key: Date.now(),
            })
            setPulseKey((k) => k + 1)
          }
          lastTotal.current = next.totalBids
          setSnap(next)
        }
      } catch {
        // Réseau instable pendant le live : on garde le dernier état connu.
      }
      if (alive) timer = setTimeout(tick, POLL_MS)
    }
    timer = setTimeout(tick, POLL_MS)
    return () => {
      alive = false
      clearTimeout(timer)
    }
  }, [initial.id])

  // Horloge locale (fluide entre deux mises à jour).
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])

  // Le bandeau « nouvelle enchère » disparaît tout seul.
  useEffect(() => {
    if (!banner) return
    const id = setTimeout(() => setBanner(null), BANNER_MS)
    return () => clearTimeout(id)
  }, [banner])

  const remaining = Date.parse(snap.endTime) - (now + offset)
  const isOpen = ['ACTIVE', 'ENDING_SOON'].includes(snap.status)
  const isScheduled = snap.status === 'SCHEDULED'
  const isClosing = isOpen && remaining <= 0
  const isEnded = !isOpen && !isScheduled
  const critical = isOpen && remaining > 0 && remaining <= 60_000
  const hasBids = snap.totalBids > 0

  const qrMarkup = useMemo(() => ({ __html: qrSvg }), [qrSvg])

  return (
    <main
      data-theme="dark"
      className={`live-root min-h-[100dvh] w-full flex items-end justify-center p-[3vmin] text-white ${
        transparent
          ? 'bg-transparent'
          : 'bg-[radial-gradient(ellipse_at_top,#2a0610_0%,#0a0a0a_60%)]'
      }`}
    >
      <div className="relative w-full max-w-[680px]">
        {/* Bandeau nouvelle enchère */}
        {banner && (
          <div
            key={banner.key}
            className="live-banner absolute -top-[2vmin] left-0 right-0 -translate-y-full flex justify-center"
          >
            <div className="rounded-2xl bg-[#e11d48] px-[3vmin] py-[1.6vmin] text-center shadow-[0_10px_40px_rgba(225,29,72,0.55)]">
              <div className="text-[2.2vmin] font-bold uppercase tracking-[0.2em] text-white/80">
                Nouvelle enchère
              </div>
              <div className="text-[4.2vmin] font-black leading-tight">
                {banner.who} · {formatEuro(banner.amount)}
              </div>
            </div>
          </div>
        )}

        <section className="rounded-[3vmin] border border-white/10 bg-[#0d0d10]/90 p-[3vmin] shadow-2xl backdrop-blur-md">
          {/* En-tête */}
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-[1vmin] rounded-full bg-[#e11d48] px-[2vmin] py-[0.8vmin] text-[2.2vmin] font-black uppercase tracking-[0.18em]">
              <span className="live-dot h-[1.4vmin] w-[1.4vmin] rounded-full bg-white" />
              {isEnded ? 'Terminé' : isScheduled ? 'Bientôt' : 'Enchère en direct'}
            </span>
            <span className="text-[2.2vmin] font-black tracking-[0.2em] text-white/70">
              318 LEGAACY
            </span>
          </div>

          {/* Beat */}
          <div className="mt-[2.4vmin] flex items-center gap-[2.4vmin]">
            <div className="h-[13vmin] w-[13vmin] shrink-0 overflow-hidden rounded-[2vmin] bg-gradient-to-br from-[#2a0610] to-[#111]">
              {snap.beat.coverImage && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={snap.beat.coverImage} alt="" className="h-full w-full object-cover" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-[4.4vmin] font-black leading-tight">
                {snap.beat.title}
              </h1>
              <p className="truncate text-[2.6vmin] text-white/60">
                {snap.beat.producer} · {snap.beat.genre} · {snap.beat.bpm} BPM
              </p>
              <p className="mt-[0.6vmin] text-[2.2vmin] font-bold uppercase tracking-[0.15em] text-[#ff4d6d]">
                Exclusivité · stems inclus
              </p>
            </div>
          </div>

          {/* Prix + chrono */}
          <div className="mt-[2.8vmin] grid grid-cols-[1fr_auto] items-end gap-[2vmin]">
            <div>
              <div className="text-[2.2vmin] font-bold uppercase tracking-[0.18em] text-white/50">
                {isEnded
                  ? hasBids
                    ? 'Adjugé à'
                    : 'Prix de départ'
                  : hasBids
                    ? 'Enchère actuelle'
                    : 'Mise de départ'}
              </div>
              <div
                key={pulseKey}
                className="live-price text-[11vmin] font-black leading-none tabular-nums"
              >
                {formatEuro(snap.currentBid)}
              </div>
              <div className="mt-[1vmin] text-[2.8vmin] text-white/80">
                {isEnded
                  ? hasBids
                    ? `Remporté par ${snap.winner || snap.lastBidder || '—'}`
                    : 'Aucune enchère cette fois'
                  : hasBids
                    ? `En tête : ${snap.lastBidder} · ${snap.totalBids} mise${snap.totalBids > 1 ? 's' : ''}`
                    : 'Sois le premier à enchérir'}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[2.2vmin] font-bold uppercase tracking-[0.18em] text-white/50">
                {isEnded ? 'Statut' : 'Fin dans'}
              </div>
              <div
                className={`text-[8vmin] font-black leading-none tabular-nums ${
                  critical ? 'live-critical text-[#ff4d6d]' : ''
                }`}
              >
                {isEnded ? 'FIN' : isClosing ? '00:00' : formatClock(remaining)}
              </div>
            </div>
          </div>

          {/* Appel à l'action */}
          {!isEnded && (
            <div className="mt-[2.8vmin] flex items-center gap-[2.4vmin] rounded-[2vmin] bg-white/[0.04] p-[2vmin]">
              <div
                className="h-[16vmin] w-[16vmin] shrink-0 overflow-hidden rounded-[1.4vmin] bg-white p-[0.6vmin] [&>svg]:h-full [&>svg]:w-full"
                dangerouslySetInnerHTML={qrMarkup}
              />
              <div className="min-w-0">
                <div className="text-[3.4vmin] font-black leading-tight">Scanne pour enchérir</div>
                <div className="text-[2.8vmin] text-white/70">{siteLabel}</div>
                <div className="mt-[0.8vmin] text-[2.6vmin] font-bold text-[#ff4d6d]">
                  Mise minimum : {formatEuro(snap.minNextBid)}
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}

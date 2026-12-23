'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { loginPath } from '@/lib/login-path'
import { useSession } from 'next-auth/react'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import HomeBidForm, { type BidUpdate } from '@/components/auction/HomeBidForm'
import SimilarBeats from '@/components/auction/SimilarBeats'
import Header from '@/components/layout/Header'
import AddToPlaylistButton from '@/components/playlist/AddToPlaylistButton'
import BeatSleeve from '@/components/ui/BeatSleeve'
import BeatWave from '@/components/ui/BeatWave'
import PlayIcon from '@/components/ui/PlayIcon'
import ReportButton from '@/components/ui/ReportButton'
import ShareButton from '@/components/ui/ShareButton'
import WatchlistButton from '@/components/ui/WatchlistButton'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import { useTheme } from '@/contexts/ThemeContext'
import { useRealtimeAuction } from '@/hooks/useRealtimeAuction'
import { useTranslation } from '@/i18n/LanguageContext'
import { toPublicLicenseType } from '@/lib/beat-pricing'
import { cleanBeatTitle } from '@/lib/beat-title'
import { maskBidderName } from '@/lib/bidder-name'
import { LICENSE_DETAILS } from '@/lib/licenses'
import {
  getLicensedAudioFormats,
  PUBLIC_LICENSE_RIGHTS,
  type PublicAudioFormat,
} from '@/lib/public-license-summary'
import { formatTimeLeft } from '@/lib/time-left'

interface BidItem {
  id: string
  amount: number
  createdAt: string
  user?: { id?: string; name?: string; displayName?: string | null } | null
}

interface AuctionDetail {
  id: string
  startPrice: number
  currentBid: number
  bidIncrement: number
  buyNowPrice: number | null
  licenseType: string
  status: string
  startTime: string
  endTime: string
  totalBids: number
  antiSnipeMinutes: number
  winnerId: string | null
  winningLicense: string | null
  finalPrice: number | null
  paidAt: string | null
  winner?: { name: string; displayName: string | null } | null
  beat: {
    id: string
    title: string
    description: string | null
    audioUrl: string
    coverImage: string | null
    genre: string
    mood: string | null
    bpm: number
    key: string | null
    tags: string
    producer: { id: string; name: string; displayName: string | null }
  }
  bids: BidItem[]
  audioFormats: PublicAudioFormat[]
}

const POLL_MS = 15_000
const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!)

function parseTags(value: string): string[] {
  try {
    const tags: unknown = JSON.parse(value || '[]')
    return Array.isArray(tags) ? tags.filter((tag): tag is string => typeof tag === 'string') : []
  } catch {
    return []
  }
}

function BuyNowPaymentForm({
  label,
  auctionId,
  onSuccess,
  onError,
}: {
  label: string
  auctionId: string
  onSuccess: () => void
  onError: (message: string) => void
}) {
  const stripe = useStripe()
  const elements = useElements()
  const [paying, setPaying] = useState(false)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!stripe || !elements) return
    setPaying(true)
    onError('')

    const { error } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: window.location.href },
      redirect: 'if_required',
    })
    if (error) {
      onError(error.message || 'Erreur lors du paiement')
      setPaying(false)
      return
    }
    // Paiement réussi : on finalise l'enchère.
    try {
      await fetch(`/api/auctions/${auctionId}/buy-now/confirm`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
    } catch {}
    onSuccess()
  }

  return (
    <form onSubmit={handleSubmit}>
      <PaymentElement
        options={{
          layout: 'tabs',
          defaultValues: { billingDetails: { address: { country: 'FR' } } },
        }}
      />
      <button
        type="submit"
        disabled={!stripe || paying}
        className="btn f"
        style={{ width: '100%', marginTop: 16 }}
      >
        {paying ? 'Traitement…' : label}
      </button>
    </form>
  )
}

export default function AuctionClient({ auctionId }: { auctionId: string }) {
  const { data: session, status: sessionStatus } = useSession()
  const router = useRouter()
  const { locale } = useTranslation()
  const { theme } = useTheme()
  const { playingId, togglePlay } = usePublicPreview()

  const [auction, setAuction] = useState<AuctionDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [now, setNow] = useState(0)
  const [buyingNow, setBuyingNow] = useState(false)
  const [buyNowSecret, setBuyNowSecret] = useState<string | null>(null)
  const [buyNowError, setBuyNowError] = useState('')
  const latestBid = useRef(0)
  const finalizeCalled = useRef(false)
  const realtime = useRealtimeAuction(auctionId)

  const fr = locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const money = useCallback(
    (amount: number) =>
      new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {
        style: 'currency',
        currency: 'EUR',
        minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
      }).format(amount),
    [fr]
  )
  const date = (iso: string) =>
    new Date(iso).toLocaleString(fr ? 'fr-FR' : 'en-GB', {
      dateStyle: 'long',
      timeStyle: 'short',
      timeZone: 'Europe/Paris',
    })

  const fetchAuction = useCallback(async () => {
    try {
      const response = await fetch(`/api/auctions/${auctionId}`)
      if (response.status === 404) {
        setAuction(null)
        setLoadError(false)
        return null
      }
      if (!response.ok) throw new Error()
      const data = (await response.json()) as AuctionDetail
      // Une réponse plus ancienne n'efface pas la mise qui vient d'être posée.
      const next = { ...data, currentBid: Math.max(data.currentBid, latestBid.current) }
      setAuction(next)
      setLoadError(false)
      return next
    } catch {
      setLoadError(true)
      return null
    } finally {
      setLoading(false)
    }
  }, [auctionId])

  useEffect(() => {
    void fetchAuction()
    setNow(Date.now())
    const clock = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(clock)
  }, [fetchAuction])

  // Une mise arrive en direct : on relit l'enchère (prix, fin, historique).
  useEffect(() => {
    if (realtime.currentBid > 0) void fetchAuction()
  }, [realtime.currentBid, realtime.bidCount, realtime.status, fetchAuction])

  const isOpen = auction?.status === 'ACTIVE' || auction?.status === 'ENDING_SOON'
  const left = auction ? new Date(auction.endTime).getTime() - now : 0

  // Filet de sécurité si le direct est coupé.
  useEffect(() => {
    if (!isOpen) return
    const poll = setInterval(() => {
      if (!document.hidden) void fetchAuction()
    }, POLL_MS)
    return () => clearInterval(poll)
  }, [isOpen, fetchAuction])

  // Le premier visiteur présent à la fin déclenche la clôture.
  useEffect(() => {
    if (!now || !isOpen || left > 0 || finalizeCalled.current) return
    finalizeCalled.current = true
    void fetch('/api/auctions/finalize', { method: 'POST' })
      .then(() => fetchAuction())
      .catch(() => {})
  }, [now, isOpen, left, fetchAuction])

  const bidPlaced = (_id: string, update: BidUpdate) => {
    latestBid.current = update.currentBid
    setAuction((current) =>
      current ? { ...current, ...update, endTime: update.endTime || current.endTime } : current
    )
    void fetchAuction()
  }

  const buyNow = async () => {
    if (!session) {
      router.push(loginPath())
      return
    }
    setBuyingNow(true)
    setBuyNowError('')
    try {
      const response = await fetch(`/api/auctions/${auctionId}/buy-now`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      })
      const data = await response.json()
      if (response.ok) setBuyNowSecret(data.clientSecret)
      else setBuyNowError(data.error || l("Erreur lors de l'achat", 'Purchase failed'))
    } catch {
      setBuyNowError(l('Erreur de connexion', 'Connection error'))
    } finally {
      setBuyingNow(false)
    }
  }

  if (!auction) {
    return (
      <div className="s3 page">
        <Header />
        <main id="main-content" className="w page-end">
          {loading ? (
            <p role="status" className="dim" style={{ paddingTop: 40 }}>
              {l('Chargement de l’enchère…', 'Loading the auction…')}
            </p>
          ) : (
            <div className="void" style={{ marginTop: 40 }}>
              <h1 className="ttl" style={{ paddingTop: 0 }}>
                {loadError
                  ? l('Enchère indisponible', 'Auction unavailable')
                  : l('Enchère introuvable', 'Auction not found')}
              </h1>
              {loadError ? (
                <button type="button" className="btn f" onClick={() => void fetchAuction()}>
                  {l('Réessayer', 'Try again')}
                </button>
              ) : (
                <Link className="btn f" href="/marketplace">
                  {l('Voir les enchères', 'See the auctions')}
                </Link>
              )}
            </div>
          )}
        </main>
      </div>
    )
  }

  const { beat } = auction
  const producer = beat.producer.displayName || beat.producer.name
  const title = cleanBeatTitle(beat.title, producer)
  const isScheduled = auction.status === 'SCHEDULED'
  const isLive = isOpen && left > 0
  const formats = auction.audioFormats ?? []
  const userId = session?.user?.id ?? null
  const isWinner = Boolean(userId && auction.winnerId === userId)
  const isPaid = Boolean(auction.paidAt)
  const license = toPublicLicenseType(
    !isOpen && !isScheduled && auction.winningLicense ? auction.winningLicense : auction.licenseType
  )
  const files = license ? getLicensedAudioFormats(formats, license) : []
  const price = isScheduled
    ? auction.startPrice
    : isOpen
      ? auction.currentBid
      : auction.finalPrice || auction.currentBid
  const playing = playingId === beat.id
  const play = () => togglePlay(beat.id, beat.audioUrl, title, producer)
  const tags = parseTags(beat.tags)
  const count = auction.totalBids
  const bidder = (bid: BidItem) =>
    userId && bid.user?.id === userId
      ? l('Toi', 'You')
      : (maskBidderName(bid.user?.displayName || bid.user?.name) ?? l('Enchérisseur', 'Bidder'))
  const winnerName =
    maskBidderName(auction.winner?.displayName || auction.winner?.name) ??
    (auction.winnerId && auction.bids[0] ? bidder(auction.bids[0]) : null)
  const participated = Boolean(userId && auction.bids.some((bid) => bid.user?.id === userId))
  const status = isScheduled
    ? l('Enchère programmée', 'Scheduled auction')
    : isLive
      ? l('Aux enchères maintenant', 'Up for auction now')
      : l('Enchère terminée', 'Auction ended')

  const renderEnd = () => {
    if (isWinner && !isPaid) {
      return (
        <>
          <p className="res">{l('Tu as gagné', 'You won')}</p>
          <p className="note">
            {l(
              'Règle ton achat sous 48 h pour recevoir le beat, les fichiers et le contrat.',
              'Pay within 48 h to receive the beat, the files and the contract.'
            )}
          </p>
          <div className="alt">
            <Link className="btn b" href={`/checkout/${auction.id}`}>
              {l('Payer', 'Pay')} {money(price)}
            </Link>
          </div>
        </>
      )
    }
    if (isWinner) {
      return (
        <>
          <p className="res">{l('Ce beat est à toi', 'This beat is yours')}</p>
          <div className="alt">
            <Link className="btn f" href="/purchases">
              {l('Télécharger mon beat', 'Download my beat')}
            </Link>
          </div>
        </>
      )
    }
    return (
      <>
        <p>
          {count === 0
            ? l('Aucune mise n’a été placée.', 'No bid was placed.')
            : isOpen
              ? l('Clôture en cours…', 'Closing…')
              : winnerName
                ? l(`Remportée par ${winnerName}.`, `Won by ${winnerName}.`)
                : l('La vente est close.', 'The sale is closed.')}{' '}
          {participated && l('Tu n’as pas remporté cette enchère.', 'You did not win this one.')}
        </p>
        <div className="alt">
          <Link className="btn f" href="/marketplace">
            {l('Voir les autres enchères', 'See other auctions')}
          </Link>
        </div>
      </>
    )
  }

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="page-end">
        <div className="crumb w">
          <Link className="txt" href="/marketplace">
            {l('Toutes les enchères', 'All auctions')}
          </Link>
          <div className="tools">
            <AddToPlaylistButton beatId={beat.id} />
            <WatchlistButton auctionId={auction.id} />
            <ShareButton
              url={`/auction/${auction.id}`}
              title={`${title} - Enchère sur 318 LEGAACY`}
              description={`Enchéris sur « ${title} » par ${producer} sur 318 LEGAACY Marketplace`}
            />
            <ReportButton type="AUCTION" targetAuctionId={auction.id} />
          </div>
        </div>

        <article className="lot">
          <div className="pic">
            <div className="mb">
              <span>{status}</span>
              <span className="num">
                <b>{money(price)}</b>
                {isLive && formatTimeLeft(left, fr)}
              </span>
            </div>
            <BeatSleeve
              id={beat.id}
              title={title}
              bpm={beat.bpm}
              image={beat.coverImage}
              sizes="(max-width: 680px) 100vw, 45vw"
              priority
            />
          </div>
          <div className="inf">
            <div>
              <span className="nl">{status}</span>
              <h1 className={title.length > 22 ? 'long' : undefined}>{title}</h1>
              <p>
                <Link className="txt" href={`/producer/${beat.producer.id}`}>
                  {producer}
                </Link>
                <span className="dim">
                  ,{' '}
                  {[beat.genre, `${beat.bpm} BPM`, beat.key, beat.mood].filter(Boolean).join(', ')}
                </span>
              </p>
            </div>
            {beat.audioUrl && (
              <div className="wv">
                <button
                  type="button"
                  className="pb"
                  onClick={play}
                  aria-label={`${playing ? l('Mettre en pause', 'Pause') : l('Écouter', 'Play')} ${title}`}
                >
                  <PlayIcon playing={playing} />
                </button>
                <BeatWave id={beat.id} bars={110} onStart={play} />
              </div>
            )}
            <div className="pr">
              <div>
                {(isScheduled || (!isLive && count > 0)) && (
                  <span className="dim" style={{ display: 'block', marginBottom: 14 }}>
                    {isScheduled
                      ? l('Prix de départ', 'Starting price')
                      : l('Prix final', 'Final price')}
                  </span>
                )}
                <div className="p">
                  <span key={price} className="up" style={{ display: 'inline-block' }}>
                    {money(price)}
                  </span>
                </div>
              </div>
              {isLive && (
                <div style={{ textAlign: 'right' }}>
                  <span className="dim">{l('Temps restant', 'Time left')}</span>
                  <div className="t">{formatTimeLeft(left, fr)}</div>
                </div>
              )}
            </div>
            <div>
              {isScheduled ? (
                <p>
                  {l('Ouverture le', 'Opens on')}{' '}
                  <time dateTime={auction.startTime}>{date(auction.startTime)}</time>{' '}
                  {l('(heure de Paris).', '(Paris time).')}
                </p>
              ) : isLive ? (
                <>
                  <p style={{ marginBottom: 12 }}>
                    {count
                      ? `${count} ${l(count > 1 ? 'mises' : 'mise', count > 1 ? 'bids' : 'bid')}, ${l('départ à', 'started at')} ${money(auction.startPrice)}`
                      : l('Aucune mise pour le moment', 'No bids yet')}
                  </p>
                  <HomeBidForm
                    auction={auction}
                    ended={!isLive}
                    signedIn={sessionStatus === 'authenticated'}
                    detailed
                    fr={fr}
                    money={money}
                    onBidPlaced={bidPlaced}
                    onRefresh={fetchAuction}
                  />
                  {auction.buyNowPrice &&
                    (buyNowSecret ? (
                      <div className="pay">
                        <Elements
                          stripe={stripePromise}
                          options={{
                            clientSecret: buyNowSecret,
                            appearance: {
                              theme: theme === 'light' ? 'stripe' : 'night',
                              variables: { borderRadius: '3px' },
                            },
                          }}
                        >
                          <BuyNowPaymentForm
                            label={`${l('Payer', 'Pay')} ${money(auction.buyNowPrice)}`}
                            auctionId={auction.id}
                            onSuccess={() => {
                              setBuyNowSecret(null)
                              void fetchAuction()
                            }}
                            onError={setBuyNowError}
                          />
                        </Elements>
                        <button
                          type="button"
                          className="txt"
                          style={{ marginTop: 14 }}
                          onClick={() => setBuyNowSecret(null)}
                        >
                          {l('Annuler', 'Cancel')}
                        </button>
                      </div>
                    ) : (
                      <div className="alt">
                        <button
                          type="button"
                          className="btn"
                          disabled={buyingNow}
                          onClick={() => void buyNow()}
                        >
                          {buyingNow
                            ? l('Chargement…', 'Loading…')
                            : `${l('Acheter tout de suite', 'Buy it now')}, ${money(auction.buyNowPrice)}`}
                        </button>
                        <span className="dim">
                          {l('Sans attendre la fin de l’enchère.', 'No need to wait for the end.')}
                        </span>
                      </div>
                    ))}
                  {buyNowError && (
                    <p className="err" role="alert">
                      {buyNowError}
                    </p>
                  )}
                </>
              ) : (
                renderEnd()
              )}
            </div>
          </div>
        </article>

        <div className="sec w two">
          <section>
            <div className="st">
              <h2>{l('Ce que tu gagnes', 'What you win')}</h2>
            </div>
            <dl className="facts">
              {license && (
                <div>
                  <dt>{l('Licence', 'Licence')}</dt>
                  <dd>
                    {LICENSE_DETAILS[license].label}. {PUBLIC_LICENSE_RIGHTS[license]}.
                    {license === 'EXCLUSIVE' &&
                      l(
                        ' Les licences non exclusives déjà accordées restent valables.',
                        ' Non-exclusive licences already granted remain valid.'
                      )}
                  </dd>
                </div>
              )}
              <div>
                <dt>{l('Fichiers', 'Files')}</dt>
                <dd>{files.length ? files.join(', ') : l('Non renseignés', 'Not specified')}</dd>
              </div>
              <div>
                <dt>{l('Prix', 'Price')}</dt>
                <dd>
                  {l(
                    'Tu paies exactement ta mise, sous 48 h après la fin.',
                    'You pay exactly what you bid, within 48 h of the end.'
                  )}
                </dd>
              </div>
              <div>
                <dt>{l('Dernières minutes', 'Last minutes')}</dt>
                <dd>
                  {l(
                    `Une mise dans les ${auction.antiSnipeMinutes} dernières minutes prolonge l’enchère.`,
                    `A bid in the last ${auction.antiSnipeMinutes} minutes extends the auction.`
                  )}
                </dd>
              </div>
              <div>
                <dt>{l('Édition', 'Publishing')}</dt>
                <dd>
                  {l(
                    '318 LEGAACY perçoit 5 % de la seule part des revenus nets d’édition revenant au producteur/compositeur. Les parts de l’artiste et des autres auteurs ne sont pas touchées.',
                    '318 LEGAACY receives 5% of the producer/composer’s share of net publishing income only. The shares of the artist and other writers are not affected.'
                  )}
                </dd>
              </div>
            </dl>
            <div className="lks">
              <Link className="txt" href="/faq?section=licenses">
                {l('Comprendre les licences', 'Licences explained')}
              </Link>
              <button
                type="button"
                className="txt"
                onClick={() => window.dispatchEvent(new Event('open-bpm'))}
              >
                {l('Poser une question', 'Ask a question')}
              </button>
            </div>
          </section>

          <section>
            <div className="st">
              <h2>{l('Les mises', 'Bids')}</h2>
            </div>
            {auction.bids.length > 0 ? (
              <ol className="hist">
                {auction.bids.slice(0, 10).map((bid) => (
                  <li key={bid.id}>
                    <span>{bidder(bid)}</span>
                    <span className="num">{money(bid.amount)}</span>
                    <time dateTime={bid.createdAt}>
                      {new Date(bid.createdAt).toLocaleString(fr ? 'fr-FR' : 'en-GB', {
                        day: '2-digit',
                        month: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="void">
                <p>
                  {isLive
                    ? l(
                        'Personne n’a encore misé. À toi l’honneur.',
                        'Nobody has bid yet. Go first.'
                      )
                    : l('Aucune mise.', 'No bids.')}
                </p>
              </div>
            )}
          </section>
        </div>

        {(beat.description || tags.length > 0) && (
          <section className="sec w">
            <div className="st">
              <h2>{l('À propos du beat', 'About the beat')}</h2>
            </div>
            {beat.description && (
              <p className="lead" style={{ whiteSpace: 'pre-line' }}>
                {beat.description}
              </p>
            )}
            {tags.length > 0 && <p className="note">{tags.join(', ')}</p>}
          </section>
        )}

        <SimilarBeats auctionId={auction.id} fr={fr} money={money} />
      </main>
    </div>
  )
}

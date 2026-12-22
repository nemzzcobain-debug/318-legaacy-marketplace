'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Header from '@/components/layout/Header'
import HomeBidForm, { type BidUpdate } from '@/components/auction/HomeBidForm'
import BeatSleeve, { seedOf } from '@/components/ui/BeatSleeve'
import WatchlistButton from '@/components/ui/WatchlistButton'
import { usePreviewProgress, usePublicPreview } from '@/contexts/PublicPreviewContext'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'
import type { PublicLicenseType } from '@/lib/licenses'

interface LiveAuction {
  id: string
  currentBid: number
  startPrice: number
  bidIncrement?: number
  totalBids: number
  endTime: string
  licenseType: string
  bids?: { user?: { name?: string | null } | null }[]
  beat: {
    id: string
    title: string
    genre: string
    bpm: number
    key: string | null
    audioUrl: string
    coverImage: string | null
    producer: { id: string; name: string; displayName: string | null; avatar: string | null }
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
  licensePrices: Record<PublicLicenseType, number | null>
  producer: { id: string; name: string; avatar: string | null }
  auction: { id: string } | null
}

interface DirectBeat {
  id: string
  title: string
  genre: string
  bpm: number
  key: string | null
  coverImage: string | null
  audioUrl: string
  producer: string
  price: number
}

interface Maker {
  id: string
  name: string
  avatar: string | null
  totalBeats: number
}

interface HomepageData {
  featuredProducers: Maker[]
  featuredBeats: FeaturedBeat[]
  nouveautesBeats: DirectBeat[]
}

interface Track {
  id: string
  url: string
  title: string
  producer: string
}

const POLL_MS = 15_000
const LICENSES: { type: PublicLicenseType; fr: [string, string]; en: [string, string] }[] = [
  {
    type: 'BASIC',
    fr: ['Basique', 'MP3, jusqu’à 5 000 écoutes'],
    en: ['Basic', 'MP3, up to 5,000 streams'],
  },
  {
    type: 'PREMIUM',
    fr: ['Premium', 'MP3 et WAV, jusqu’à 100 000 écoutes'],
    en: ['Premium', 'MP3 and WAV, up to 100,000 streams'],
  },
  {
    type: 'EXCLUSIVE',
    fr: ['Exclusive', 'MP3, WAV, stems et droits exclusifs'],
    en: ['Exclusive', 'MP3, WAV, stems and exclusive rights'],
  },
]

const pad = (value: number) => String(value).padStart(2, '0')

function formatLeft(milliseconds: number, fr: boolean): string {
  const total = Math.max(0, Math.floor(milliseconds / 1000))
  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const clock = `${pad(minutes)}:${pad(total % 60)}`
  if (days) return `${days}${fr ? ' j' : ' d'} ${hours}:${clock}`
  return hours ? `${hours}:${clock}` : clock
}

/** « Sylvain » devient « Sy*** » : on ne montre jamais le nom d'un enchérisseur. */
const maskName = (name?: string | null) => (name?.trim() ? `${name.trim().slice(0, 2)}***` : null)

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'} />
    </svg>
  )
}

/** Repère de lecture : un clic déplace la lecture. Le clavier passe par le lecteur du bas. */
function Wave({ id, bars, onStart }: { id: string; bars: number; onStart: () => void }) {
  const { trackId, ratio, seek } = usePreviewProgress()
  const heights = useMemo(() => {
    let seed = seedOf(id)
    return Array.from({ length: bars }, (_, index) => {
      seed = (seed * 9301 + 49297) % 233280
      const shape = 40 + 30 * Math.abs(Math.sin(index * 0.07))
      return Math.round(12 + Math.abs(Math.sin(index * 0.31 + (seed % 7))) * shape + (seed % 20))
    })
  }, [id, bars])
  const active = trackId === id
  return (
    <div
      className="mw"
      aria-hidden="true"
      onClick={(event) => {
        event.stopPropagation()
        if (!active) return onStart()
        const box = event.currentTarget.getBoundingClientRect()
        seek((event.clientX - box.left) / box.width)
      }}
    >
      {heights.map((height, index) => (
        <i
          key={index}
          className={active && index / bars < ratio ? 'on' : undefined}
          style={{ height: `${height}%` }}
        />
      ))}
    </div>
  )
}

function makerFace(maker: Maker, sizes: string) {
  return (
    <span className="art" aria-hidden="true">
      {maker.avatar ? (
        <Image src={maker.avatar} alt="" fill sizes={sizes} />
      ) : (
        <span className="ini">{maker.name.trim().charAt(0)}</span>
      )}
    </span>
  )
}

export default function Home() {
  const router = useRouter()
  const { data: session, status } = useSession()
  const { locale } = useTranslation()
  const { playingId, togglePlay } = usePublicPreview()
  const [auctions, setAuctions] = useState<LiveAuction[] | null>(null)
  const [auctionsError, setAuctionsError] = useState(false)
  const [homepage, setHomepage] = useState<HomepageData | null>(null)
  const [homepageError, setHomepageError] = useState(false)
  const [now, setNow] = useState(0)
  const [genre, setGenre] = useState('')
  const [maxBpm, setMaxBpm] = useState<number | null>(null)
  const [sort, setSort] = useState('new')
  const [shownMaker, setShownMaker] = useState(0)
  // Une mise vient d'être posée : une réponse plus ancienne ne doit pas l'effacer.
  const latestBid = useRef(new Map<string, number>())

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

  const fetchAuctions = useCallback(async () => {
    const response = await fetch('/api/auctions?status=active&limit=6&sort=most_bids')
    if (!response.ok) throw new Error('Impossible de charger les enchères')
    const data = await response.json()
    const next: LiveAuction[] = (Array.isArray(data.auctions) ? data.auctions : []).map(
      (auction: LiveAuction) => ({
        ...auction,
        currentBid: Math.max(
          auction.currentBid || auction.startPrice,
          latestBid.current.get(auction.id) ?? 0
        ),
      })
    )
    // L'ordre reste stable pendant la visite : le lot en tête ne saute pas sous le doigt.
    setAuctions((previous) => {
      const rank = new Map((previous ?? []).map(({ id }, index) => [id, index]))
      return [...next].sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99))
    })
    setAuctionsError(false)
    return next
  }, [])

  const refreshAuction = useCallback(
    async (auctionId: string) => {
      try {
        return (await fetchAuctions()).find(({ id }) => id === auctionId) ?? null
      } catch {
        return null
      }
    },
    [fetchAuctions]
  )

  const bidPlaced = useCallback((auctionId: string, update: BidUpdate) => {
    latestBid.current.set(auctionId, update.currentBid)
    setAuctions(
      (list) =>
        list?.map((auction) =>
          auction.id === auctionId
            ? {
                ...auction,
                currentBid: update.currentBid,
                totalBids: update.totalBids,
                endTime: update.endTime || auction.endTime,
                bids: undefined,
              }
            : auction
        ) ?? list
    )
  }, [])

  const loadHomepage = useCallback(async () => {
    try {
      const response = await fetch('/api/homepage')
      if (!response.ok) throw new Error()
      const data = await response.json()
      setHomepage({
        featuredProducers: data.featuredProducers ?? [],
        featuredBeats: data.featuredBeats ?? [],
        nouveautesBeats: data.nouveautesBeats ?? [],
      })
      setHomepageError(false)
    } catch {
      setHomepageError(true)
    }
  }, [])

  useEffect(() => {
    setNow(Date.now())
    const load = () => void fetchAuctions().catch(() => setAuctionsError(true))
    load()
    void loadHomepage()
    const clock = setInterval(() => setNow(Date.now()), 1000)
    const poll = setInterval(() => {
      if (!document.hidden) load()
    }, POLL_MS)
    return () => {
      clearInterval(clock)
      clearInterval(poll)
    }
  }, [fetchAuctions, loadHomepage])

  const directBeats = useMemo(() => homepage?.nouveautesBeats ?? [], [homepage])
  const genres = useMemo(() => [...new Set(directBeats.map((beat) => beat.genre))], [directBeats])
  const bpms = directBeats.map((beat) => beat.bpm)
  const [lowBpm, highBpm] = [Math.min(...bpms, 200), Math.max(...bpms, 60)]
  const visibleBeats = directBeats
    .filter((beat) => (!genre || beat.genre === genre) && beat.bpm <= (maxBpm ?? highBpm))
    .sort((a, b) =>
      sort === 'asc'
        ? a.price - b.price
        : sort === 'desc'
          ? b.price - a.price
          : sort === 'bpm'
            ? a.bpm - b.bpm
            : 0
    )

  const hero = auctions?.[0]
  const others = auctions?.slice(1) ?? []
  const week = homepage?.featuredBeats[0]
  const makers = homepage?.featuredProducers ?? []
  const shown = makers[shownMaker] ?? makers[0]
  const role = (session?.user as { role?: string } | undefined)?.role
  const sellHref = role === 'PRODUCER' || role === 'ADMIN' ? '/producers/upload' : '/register'

  const auctionInfo = (auction: LiveAuction) => {
    const producer = auction.beat.producer.displayName || auction.beat.producer.name
    const left = new Date(auction.endTime).getTime() - now
    const bidder = maskName(auction.bids?.[0]?.user?.name)
    const count = auction.totalBids
    const activity = count
      ? `${bidder ? l(`Dernière mise de ${bidder}, `, `Last bid by ${bidder}, `) : ''}${count} ${l(count > 1 ? 'mises' : 'mise', count > 1 ? 'bids' : 'bid')}, ${l('départ à', 'started at')} ${money(auction.startPrice)}`
      : l('Aucune mise pour le moment', 'No bids yet')
    return {
      producer,
      title: cleanBeatTitle(auction.beat.title, producer),
      ended: left <= 0,
      time: left > 0 ? formatLeft(left, fr) : l('Terminée', 'Ended'),
      activity,
    }
  }
  const auctionTracks: Track[] = (auctions ?? [])
    .filter(({ beat }) => beat.audioUrl)
    .map((auction) => {
      const { title, producer } = auctionInfo(auction)
      return { id: auction.beat.id, url: auction.beat.audioUrl, title, producer }
    })
  const directTracks: Track[] = visibleBeats
    .filter((beat) => beat.audioUrl)
    .map((beat) => ({
      id: beat.id,
      url: beat.audioUrl,
      title: cleanBeatTitle(beat.title, beat.producer),
      producer: beat.producer,
    }))
  const play = (tracks: Track[], id: string) => {
    const track = tracks.find((item) => item.id === id)
    if (track) togglePlay(track.id, track.url, track.title, track.producer, tracks)
  }
  const playLabel = (id: string, title: string) =>
    `${playingId === id ? l('Mettre en pause', 'Pause') : l('Écouter', 'Play')} ${title}`
  const meta = (beat: { genre: string; bpm: number; key?: string | null }) =>
    [beat.genre, `${beat.bpm} BPM`, beat.key].filter(Boolean).join(', ')
  const bidProps = {
    signedIn: status === 'authenticated',
    fr,
    money,
    onLogin: () => router.push('/login'),
    onBidPlaced: bidPlaced,
    onRefresh: refreshAuction,
  }

  const renderHero = (auction: LiveAuction) => {
    const { title, producer, ended, time, activity } = auctionInfo(auction)
    const { beat } = auction
    return (
      <article className="lot">
        <div className="pic">
          <div className="mb">
            <span>{l('Aux enchères maintenant', 'Up for auction now')}</span>
            <span className="num">
              <b>{money(auction.currentBid)}</b>
              {time}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', minHeight: 32 }}>
              <span className="nl">{l('Aux enchères maintenant', 'Up for auction now')}</span>
              <WatchlistButton auctionId={auction.id} size="md" />
            </div>
            <h2>
              <Link className="tl" href={`/auction/${auction.id}`}>
                {title}
              </Link>
            </h2>
            <p>
              <Link className="txt" href={`/producer/${beat.producer.id}`}>
                {producer}
              </Link>
              <span className="dim">, {meta(beat)}</span>
            </p>
          </div>
          {beat.audioUrl && (
            <div className="wv">
              <button
                type="button"
                className="pb"
                onClick={() => play(auctionTracks, beat.id)}
                aria-label={playLabel(beat.id, title)}
              >
                <PlayIcon playing={playingId === beat.id} />
              </button>
              <Wave id={beat.id} bars={110} onStart={() => play(auctionTracks, beat.id)} />
            </div>
          )}
          <div className="pr">
            <div className="p">
              <span key={auction.currentBid} className="up" style={{ display: 'inline-block' }}>
                {money(auction.currentBid)}
              </span>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="dim">{l('Temps restant', 'Time left')}</span>
              <div className="t">{time}</div>
            </div>
          </div>
          <div>
            <p style={{ marginBottom: 12 }}>{activity}</p>
            <HomeBidForm key={auction.id} auction={auction} ended={ended} detailed {...bidProps} />
          </div>
        </div>
      </article>
    )
  }

  const licenses = week
    ? LICENSES.flatMap((license) => {
        const price = week.licensePrices?.[license.type]
        return price ? [{ ...license, price }] : []
      })
    : []
  const weekTitle = week ? cleanBeatTitle(week.title, week.producer.name) : ''
  const weekHref = week?.auction ? `/auction/${week.auction.id}` : `/beat/${week?.id}`
  const weekTrack: Track[] = week?.audioUrl
    ? [{ id: week.id, url: week.audioUrl, title: weekTitle, producer: week.producer.name }]
    : []

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content">
        <section className="top">
          <h1 className="w">
            {(fr
              ? ['Enchéris.', 'Remporte.', 'Crée ton hit.']
              : ['Bid.', 'Win.', 'Make your hit.']
            ).map((part) => (
              <span className="l" key={part}>
                <span>{part} </span>
              </span>
            ))}
          </h1>
          {hero ? (
            renderHero(hero)
          ) : auctions === null && !auctionsError ? (
            <div className="wait" role="status">
              <span className="sr-only">{l('Chargement des enchères', 'Loading auctions')}</span>
            </div>
          ) : (
            <div className="w">
              <div className="void" style={{ padding: '44px 0' }}>
                <h2 style={{ fontSize: 'clamp(44px, 6vw, 96px)', marginBottom: 14 }}>
                  {auctionsError
                    ? l('Enchères indisponibles', 'Auctions unavailable')
                    : l('Prochaine vente bientôt', 'Next sale soon')}
                </h2>
                <p>
                  {auctionsError
                    ? l(
                        'La connexion n’a pas abouti. Réessaie dans un instant.',
                        'The connection failed. Try again in a moment.'
                      )
                    : l(
                        'Aucun beat n’est aux enchères pour le moment. Suis un beatmaker pour être prévenu de ses sorties.',
                        'No beat is up for auction right now. Follow a beatmaker to hear about new releases.'
                      )}
                </p>
                {auctionsError ? (
                  <button type="button" className="btn f" onClick={() => void refreshAuction('')}>
                    {l('Réessayer', 'Try again')}
                  </button>
                ) : (
                  <Link className="btn f" href="/producers">
                    {l('Choisir un beatmaker', 'Pick a beatmaker')}
                  </Link>
                )}
              </div>
            </div>
          )}
        </section>

        {others.length > 0 && (
          <section className="sec w">
            <div className="st">
              <h3>{l('Aussi aux enchères', 'Also up for auction')}</h3>
              <Link className="txt r" href="/marketplace">
                {l('Toutes les enchères', 'All auctions')}
              </Link>
            </div>
            {others.map((auction) => {
              const { title, producer, ended, time, activity } = auctionInfo(auction)
              const { beat } = auction
              return (
                <article className="sr" key={auction.id}>
                  <button
                    type="button"
                    className="pic2"
                    onClick={() => play(auctionTracks, beat.id)}
                    aria-label={playLabel(beat.id, title)}
                  >
                    <BeatSleeve
                      id={beat.id}
                      title={title}
                      bpm={beat.bpm}
                      image={beat.coverImage}
                      sizes="150px"
                    />
                    <PlayIcon playing={playingId === beat.id} />
                  </button>
                  <div>
                    <Link
                      className="tl d n"
                      style={{ display: 'block' }}
                      href={`/auction/${auction.id}`}
                    >
                      {title}
                    </Link>
                    <p>
                      {producer}
                      <span className="dim">, {meta(beat)}</span>
                    </p>
                    <p className="dim">{activity}</p>
                  </div>
                  <div className="pv">
                    <div className="v">{money(auction.currentBid)}</div>
                    <div className="num">{time}</div>
                  </div>
                  <HomeBidForm auction={auction} ended={ended} {...bidProps} />
                  <div className="fav">
                    <WatchlistButton auctionId={auction.id} />
                  </div>
                </article>
              )
            })}
          </section>
        )}

        {week && (
          <section className="sec">
            <div className="wk">
              <div className={`big${week.producer.avatar ? '' : ' one'}`}>
                <BeatSleeve
                  id={week.id}
                  title={weekTitle}
                  bpm={week.bpm}
                  image={week.coverImage}
                  sizes="(max-width: 1020px) 50vw, 31vw"
                />
                {week.producer.avatar && (
                  <span className="art">
                    <Image
                      src={week.producer.avatar}
                      alt={week.producer.name}
                      fill
                      sizes="(max-width: 1020px) 50vw, 31vw"
                    />
                  </span>
                )}
                {week.audioUrl && (
                  <button
                    type="button"
                    className="pb"
                    onClick={() => play(weekTrack, week.id)}
                    aria-label={playLabel(week.id, weekTitle)}
                  >
                    <PlayIcon playing={playingId === week.id} />
                  </button>
                )}
              </div>
              <div className="tx">
                <div>
                  <span>{l('Le beat de la semaine', 'Beat of the week')}</span>
                  <h3>
                    <Link className="tl" href={weekHref}>
                      {weekTitle}
                    </Link>
                  </h3>
                  <p>
                    <Link className="txt" href={`/producer/${week.producer.id}`}>
                      {week.producer.name}
                    </Link>
                    <span className="dim">, {meta(week)}</span>
                  </p>
                </div>
                <div>
                  {!week.auction && licenses.length > 0 && (
                    <dl className="lics">
                      {licenses.map(({ type, price, ...text }) => {
                        const [name, detail] = fr ? text.fr : text.en
                        return (
                          <div key={type}>
                            <dt>
                              <b>{name}</b>
                              <small>{detail}</small>
                            </dt>
                            <dd className="num">{money(price)}</dd>
                          </div>
                        )
                      })}
                    </dl>
                  )}
                  <Link className={`btn ${week.auction ? 'b' : 'f'} mt-5`} href={weekHref}>
                    {week.auction
                      ? l('Voir l’enchère', 'See the auction')
                      : l('Choisir une licence', 'Choose a licence')}
                  </Link>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="sec w">
          <div className="st">
            <h3>{l('Achat direct', 'Buy now')}</h3>
            {directBeats.length > 0 && (
              <>
                <p className="dim">
                  {l(
                    'Prix fixé par le beatmaker. Pas besoin de compte.',
                    'Price set by the beatmaker. No account needed.'
                  )}
                </p>
                <Link className="txt r" href="/nouveautes">
                  {l('Tout le catalogue', 'Full catalogue')}
                </Link>
              </>
            )}
          </div>

          {directBeats.length > 3 && (
            <div className="fb">
              <div className="tabs">
                {['', ...genres].map((name) => (
                  <button
                    type="button"
                    key={name || 'all'}
                    className={`tb${name === genre ? ' on' : ''}`}
                    aria-pressed={name === genre}
                    onClick={() => setGenre(name)}
                  >
                    {name || l('Tous', 'All')}
                  </button>
                ))}
              </div>
              <div className="sp">
                {highBpm > lowBpm && (
                  <label>
                    <span>{l('Jusqu’à', 'Up to')}</span>
                    <b className="num">{maxBpm ?? highBpm}</b> BPM
                    <input
                      type="range"
                      min={lowBpm}
                      max={highBpm}
                      value={maxBpm ?? highBpm}
                      aria-label={l('BPM maximum', 'Maximum BPM')}
                      onChange={(event) => setMaxBpm(Number(event.target.value))}
                    />
                  </label>
                )}
                <select
                  className="sel"
                  value={sort}
                  aria-label={l('Trier', 'Sort')}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="new">{l('Plus récents', 'Newest')}</option>
                  <option value="asc">{l('Moins chers', 'Lowest price')}</option>
                  <option value="desc">{l('Plus chers', 'Highest price')}</option>
                  <option value="bpm">{l('Par BPM', 'By BPM')}</option>
                </select>
              </div>
            </div>
          )}

          {visibleBeats.map((beat) => {
            const title = cleanBeatTitle(beat.title, beat.producer)
            const href = `/beat/${beat.id}`
            return (
              <div
                className={`row${playingId === beat.id ? ' pl' : ''}`}
                key={beat.id}
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest('a, button')) {
                    play(directTracks, beat.id)
                  }
                }}
              >
                <button
                  type="button"
                  className="ix"
                  onClick={() => play(directTracks, beat.id)}
                  aria-label={playLabel(beat.id, title)}
                >
                  <PlayIcon playing={playingId === beat.id} />
                </button>
                <BeatSleeve
                  id={beat.id}
                  title={title}
                  bpm={beat.bpm}
                  image={beat.coverImage}
                  sizes="64px"
                />
                <div className="t">
                  <b>
                    <Link className="tl" href={href}>
                      {title}
                    </Link>
                  </b>
                  <span>{beat.producer}</span>
                </div>
                <span className="g dim">{meta(beat)}</span>
                <Wave id={beat.id} bars={55} onStart={() => play(directTracks, beat.id)} />
                <div className="q num">
                  <small>{l('dès', 'from')}</small> {money(beat.price)}
                </div>
                <div className="act">
                  <Link
                    className="btn s"
                    href={href}
                    aria-label={`${l('Acheter', 'Buy')} ${title}`}
                  >
                    {l('Acheter', 'Buy')}
                    <span className="pz num">&nbsp;{money(beat.price)}</span>
                  </Link>
                </div>
              </div>
            )
          })}

          {directBeats.length > 0 && visibleBeats.length === 0 && (
            <div className="void">
              {l('Aucun beat ne correspond.', 'No beat matches.')}{' '}
              <button
                type="button"
                className="txt"
                onClick={() => {
                  setGenre('')
                  setMaxBpm(null)
                }}
              >
                {l('Réinitialiser les filtres', 'Reset filters')}
              </button>
            </div>
          )}
          {homepage && directBeats.length === 0 && (
            <div className="void">
              <h4>
                {l('Les prochains beats arrivent bientôt', 'The next beats are on their way')}
              </h4>
              <p>
                {l(
                  'L’équipe valide chaque prod avant de la mettre en vente.',
                  'The team checks every beat before it goes on sale.'
                )}
              </p>
            </div>
          )}
          {homepageError && !homepage && (
            <div className="void">
              {l('Le catalogue n’a pas pu être chargé.', 'The catalogue could not be loaded.')}{' '}
              <button type="button" className="txt" onClick={() => void loadHomepage()}>
                {l('Réessayer', 'Try again')}
              </button>
            </div>
          )}
        </section>

        <section className="sec w">
          <div className="st">
            <h3>{l('Qui fait les prods', 'Who makes the beats')}</h3>
            <Link className="txt r" href="/producers">
              {l('Tous les beatmakers', 'All beatmakers')}
            </Link>
          </div>
          <div className="mk">
            <div>
              {makers.map((maker, index) => (
                <div
                  key={maker.id}
                  className={`mr${index === shownMaker ? ' on' : ''}`}
                  onPointerEnter={() => setShownMaker(index)}
                  onFocus={() => setShownMaker(index)}
                >
                  {makerFace(maker, '56px')}
                  <Link className="d n" href={`/producer/${maker.id}`}>
                    {maker.name}
                  </Link>
                  {maker.totalBeats > 0 && (
                    <div className="g">
                      {maker.totalBeats} {maker.totalBeats > 1 ? 'beats' : 'beat'}
                    </div>
                  )}
                </div>
              ))}
              <div className="jn">
                <p>
                  {l(
                    'Tu fais des prods ? Mets-les aux enchères ici et garde 85 % de chaque vente.',
                    'You make beats? Auction them here and keep 85% of every sale.'
                  )}
                </p>
                <Link className="btn f" href={sellHref}>
                  {l('Vendre mes beats', 'Sell my beats')}
                </Link>
              </div>
            </div>
            {shown && <div className="ph">{makerFace(shown, '38vw')}</div>}
          </div>
        </section>
      </main>

      <footer className="w">
        <div>
          <Image
            className="md"
            src="/logo-318-marketplace.png"
            alt="318 LEGAACY"
            width={180}
            height={180}
          />
        </div>
        <div>
          <h6>{l('Plateforme', 'Platform')}</h6>
          <Link href="/marketplace">{l('Enchères', 'Auctions')}</Link>
          <Link href="/producers">Beatmakers</Link>
          <Link href="/playlists">Playlists</Link>
          <Link href="/stats">{l('Statistiques', 'Statistics')}</Link>
        </div>
        <div>
          <h6>{l('Aide', 'Help')}</h6>
          <Link href="/faq">{l('Comment ça marche', 'How it works')}</Link>
          <button
            type="button"
            style={{ padding: '4px 0' }}
            onClick={() => window.dispatchEvent(new Event('open-bpm'))}
          >
            {l('Poser une question', 'Ask a question')}
          </button>
        </div>
        <div>
          <h6>{l('Compte', 'Account')}</h6>
          {session ? (
            <>
              <Link href="/dashboard">{l('Tableau de bord', 'Dashboard')}</Link>
              <Link href="/profile/edit">{l('Mon profil', 'My profile')}</Link>
            </>
          ) : (
            <>
              <Link href="/login">{l('Connexion', 'Log in')}</Link>
              <Link href="/register">{l('Inscription', 'Sign up')}</Link>
            </>
          )}
        </div>
        <div>
          <h6>{l('Légal', 'Legal')}</h6>
          <Link href="/cgv">{l('CGV', 'Terms')}</Link>
          <Link href="/mentions-legales">{l('Mentions légales', 'Legal notice')}</Link>
          <Link href="/confidentialite">{l('Confidentialité', 'Privacy')}</Link>
        </div>
        <p className="fine">
          {l(
            '© 2026 318 LEGAACY Studio. Tous droits réservés.',
            '© 2026 318 LEGAACY Studio. All rights reserved.'
          )}
        </p>
      </footer>
    </div>
  )
}

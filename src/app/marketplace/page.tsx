'use client'

import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import HomeBidForm, { type BidUpdate } from '@/components/auction/HomeBidForm'
import Header from '@/components/layout/Header'
import BeatSleeve from '@/components/ui/BeatSleeve'
import LikeButton from '@/components/ui/LikeButton'
import PlayIcon from '@/components/ui/PlayIcon'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'
import { getLicenseDetails } from '@/lib/licenses'
import { formatTimeLeft } from '@/lib/time-left'

interface SearchAuction {
  id: string
  currentBid: number
  startPrice: number
  bidIncrement?: number
  totalBids: number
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
    _count: { likes: number }
    producer: { id: string; name: string; displayName: string | null }
  }
}

type Facet = { name: string; count: number }
type Facets = { genres: Facet[]; keys: Facet[]; moods: Facet[] }

const FILTER_NAMES = [
  'genre',
  'bpmMin',
  'bpmMax',
  'key',
  'mood',
  'priceMin',
  'priceMax',
  'licenseType',
] as const
type FilterName = (typeof FILTER_NAMES)[number]
type FilterValues = Record<FilterName, string>

const NO_FILTERS = Object.fromEntries(FILTER_NAMES.map((name) => [name, ''])) as FilterValues
const POLL_MS = 15_000

export default function MarketplaceExplorer() {
  const { data: session } = useSession()
  const { locale } = useTranslation()
  const fr = locale === 'fr'
  const role = (session?.user as { role?: string } | undefined)?.role

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="w page-end">
        <h1 className="ttl">{fr ? 'Enchères de beats' : 'Beat auctions'}</h1>
        <p className="lead">
          {fr
            ? 'Écoute l’extrait, fixe ta mise, remporte le beat. Le gagnant paie exactement ce qu’il a misé.'
            : 'Hear the preview, set your bid, win the beat. The winner pays exactly what they bid.'}
        </p>
        <nav className="lks" aria-label={fr ? 'Découvrir la marketplace' : 'Explore'}>
          <Link className="txt" href="/nouveautes">
            {fr ? 'Acheter sans enchérir' : 'Buy without bidding'}
          </Link>
          <Link className="txt" href="/producers">
            {fr ? 'Les beatmakers vérifiés' : 'Verified beatmakers'}
          </Link>
          <Link className="txt" href="/faq">
            {fr ? 'Comprendre les licences' : 'Licences explained'}
          </Link>
          <button
            type="button"
            className="txt"
            onClick={() => window.dispatchEvent(new Event('open-bpm'))}
          >
            {fr ? 'Poser une question' : 'Ask a question'}
          </button>
          {(role === 'PRODUCER' || role === 'ADMIN') && (
            <Link className="txt" href="/auctions/new">
              {fr ? 'Ajouter une enchère' : 'Add an auction'}
            </Link>
          )}
        </nav>

        <Suspense
          fallback={
            <p role="status" className="bar dim">
              {fr ? 'Chargement des enchères…' : 'Loading auctions…'}
            </p>
          }
        >
          <AuctionList fr={fr} />
        </Suspense>
      </main>
    </div>
  )
}

function AuctionList({ fr }: { fr: boolean }) {
  const router = useRouter()
  const { status } = useSession()
  const searchParams = useSearchParams()
  const urlQuery = searchParams.get('q') || ''
  const [query, setQuery] = useState(urlQuery)
  const [submittedQuery, setSubmittedQuery] = useState(urlQuery.trim())
  const [values, setValues] = useState<FilterValues>(
    () =>
      Object.fromEntries(
        FILTER_NAMES.map((name) => [name, searchParams.get(name) || ''])
      ) as FilterValues
  )
  const [sort, setSort] = useState(searchParams.get('sort') || 'ending_soon')
  const [page, setPage] = useState(1)

  const [auctions, setAuctions] = useState<SearchAuction[]>([])
  const [facets, setFacets] = useState<Facets>({ genres: [], keys: [], moods: [] })
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [showFilters, setShowFilters] = useState(false)
  const [now, setNow] = useState(0)
  const { playingId, togglePlay } = usePublicPreview()
  // Une mise vient d'être posée : une réponse plus ancienne ne doit pas l'effacer.
  const latestBid = useRef(new Map<string, number>())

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

  // La recherche de l'en-tête change l'adresse sans recharger la page.
  useEffect(() => {
    setQuery(urlQuery)
    setSubmittedQuery(urlQuery.trim())
    setPage(1)
  }, [urlQuery])

  const params = new URLSearchParams({ sort, page: String(page), limit: '18' })
  if (submittedQuery) params.set('q', submittedQuery)
  for (const name of FILTER_NAMES) if (values[name]) params.set(name, values[name])
  const request = params.toString()

  const fetchPage = useCallback(async (search: string, signal?: AbortSignal) => {
    const response = await fetch(`/api/search?${search}`, { signal })
    if (!response.ok) throw new Error('Search failed')
    const data = await response.json()
    return {
      ...data,
      auctions: (data.auctions as SearchAuction[]).map((auction) => ({
        ...auction,
        currentBid: Math.max(
          auction.currentBid || auction.startPrice,
          latestBid.current.get(auction.id) ?? 0
        ),
      })),
    } as {
      auctions: SearchAuction[]
      pagination: { total: number; totalPages: number }
      filters: Facets
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    // Court délai : la saisie d'un BPM ou d'un prix ne lance pas une requête par chiffre.
    const timer = setTimeout(async () => {
      try {
        const data = await fetchPage(request, controller.signal)
        if (controller.signal.aborted) return
        setAuctions(data.auctions)
        setTotal(data.pagination.total)
        setTotalPages(data.pagination.totalPages)
        setFacets(data.filters)
        setLoadError(false)
        setReady(true)
      } catch {
        if (!controller.signal.aborted) setLoadError(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 200)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [request, refresh, fetchPage])

  // Rafraîchit prix et temps sans changer l'ordre des lots sous le doigt.
  const syncPrices = useCallback(async () => {
    const { auctions: fresh } = await fetchPage(request)
    const byId = new Map(fresh.map((auction) => [auction.id, auction]))
    setAuctions((list) => list.map((auction) => byId.get(auction.id) ?? auction))
    return byId
  }, [fetchPage, request])

  useEffect(() => {
    setNow(Date.now())
    const clock = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(clock)
  }, [])

  useEffect(() => {
    const poll = setInterval(() => {
      if (!document.hidden) void syncPrices().catch(() => {})
    }, POLL_MS)
    return () => clearInterval(poll)
  }, [syncPrices])

  const refreshAuction = async (auctionId: string) => {
    try {
      return (await syncPrices()).get(auctionId) ?? null
    } catch {
      return null
    }
  }
  const bidPlaced = (auctionId: string, update: BidUpdate) => {
    latestBid.current.set(auctionId, update.currentBid)
    setAuctions((list) =>
      list.map((auction) =>
        auction.id === auctionId
          ? { ...auction, ...update, endTime: update.endTime || auction.endTime }
          : auction
      )
    )
  }

  const setFilter = (name: FilterName, value: string) => {
    setPage(1)
    setValues((current) => ({ ...current, [name]: value }))
  }
  const clearAll = () => {
    setPage(1)
    setQuery('')
    setSubmittedQuery('')
    setValues(NO_FILTERS)
    if (urlQuery) router.replace('/marketplace', { scroll: false })
  }

  const filterCount = [
    values.bpmMin || values.bpmMax,
    values.key,
    values.mood,
    values.priceMin || values.priceMax,
    values.licenseType,
  ].filter(Boolean).length
  const isFiltered = Boolean(submittedQuery || values.genre || filterCount)
  const hasAuctions = facets.genres.length > 0
  const names = (auction: SearchAuction) => {
    const producer = auction.beat.producer.displayName || auction.beat.producer.name
    return { producer, title: cleanBeatTitle(auction.beat.title, producer) }
  }
  const tracks = auctions
    .filter(({ beat }) => beat.audioUrl)
    .map((auction) => ({
      id: auction.beat.id,
      url: auction.beat.audioUrl,
      ...names(auction),
    }))

  const select = (name: FilterName, label: string, options: [string, string][]) => (
    <label>
      {label}
      <select
        className="sel"
        value={values[name]}
        onChange={(event) => setFilter(name, event.target.value)}
      >
        <option value="">{l('Toutes', 'All')}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
  const range = (min: FilterName, max: FilterName, label: string) => (
    <fieldset>
      <legend>{label}</legend>
      <div>
        {([min, max] as const).map((name, index) => (
          <input
            key={name}
            type="number"
            inputMode="numeric"
            min={0}
            value={values[name]}
            placeholder={index ? 'Max' : 'Min'}
            aria-label={`${label}, ${index ? 'maximum' : 'minimum'}`}
            onChange={(event) => setFilter(name, event.target.value)}
          />
        ))}
      </div>
    </fieldset>
  )

  return (
    <>
      {(hasAuctions || isFiltered) && (
        <>
          <div className="bar">
            <form
              className="qf"
              role="search"
              onSubmit={(event) => {
                event.preventDefault()
                setPage(1)
                setSubmittedQuery(query.trim())
                setRefresh((count) => count + 1)
              }}
            >
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={l('Un titre, un style, un beatmaker', 'A title, a style, a beatmaker')}
                aria-label={l(
                  'Rechercher un beat, un style ou un beatmaker',
                  'Search a beat, a style or a beatmaker'
                )}
              />
              <button type="submit" className="btn">
                {l('Rechercher', 'Search')}
              </button>
            </form>
            <div className="r">
              <button
                type="button"
                className="txt"
                aria-expanded={showFilters}
                aria-controls="auction-filters"
                onClick={() => setShowFilters(!showFilters)}
              >
                {l('Filtres', 'Filters')}
                {filterCount > 0 && ` (${filterCount})`}
              </button>
              <select
                className="sel"
                value={sort}
                aria-label={l('Trier les enchères', 'Sort auctions')}
                onChange={(event) => {
                  setPage(1)
                  setSort(event.target.value)
                }}
              >
                <option value="ending_soon">{l('Fin bientôt', 'Ending soon')}</option>
                <option value="newest">{l('Plus récentes', 'Newest')}</option>
                <option value="most_bids">{l('Plus de mises', 'Most bids')}</option>
                <option value="highest_bid">{l('Prix le plus haut', 'Highest price')}</option>
                <option value="lowest_bid">{l('Prix le plus bas', 'Lowest price')}</option>
              </select>
            </div>
          </div>

          {facets.genres.length > 1 && (
            <div
              className="tabs"
              role="group"
              aria-label={l('Filtrer par style', 'Filter by style')}
            >
              {['', ...facets.genres.map(({ name }) => name)].map((name) => (
                <button
                  type="button"
                  key={name || 'all'}
                  className={`tb${values.genre === name ? ' on' : ''}`}
                  aria-pressed={values.genre === name}
                  onClick={() => setFilter('genre', name)}
                >
                  {name || l('Tous', 'All')}
                </button>
              ))}
            </div>
          )}

          {showFilters && (
            <div className="fl" id="auction-filters">
              {range('bpmMin', 'bpmMax', 'BPM')}
              {range('priceMin', 'priceMax', l('Prix en euros', 'Price in euros'))}
              {select(
                'key',
                l('Tonalité', 'Key'),
                facets.keys.map(({ name }) => [name, name])
              )}
              {select(
                'mood',
                l('Ambiance', 'Mood'),
                facets.moods.map(({ name }) => [name, name])
              )}
              {select(
                'licenseType',
                l('Licence', 'Licence'),
                ['BASIC', 'PREMIUM', 'EXCLUSIVE'].map((type) => [
                  type,
                  getLicenseDetails(type).label,
                ])
              )}
            </div>
          )}

          <div className="cnt" aria-live="polite">
            <span>
              {!ready || loadError
                ? ''
                : `${total} ${l(total > 1 ? 'enchères en cours' : 'enchère en cours', total === 1 ? 'live auction' : 'live auctions')}${submittedQuery ? ` ${l('pour', 'for')} « ${submittedQuery} »` : ''}`}
            </span>
            {isFiltered && (
              <button type="button" className="txt" onClick={clearAll}>
                {l('Tout effacer', 'Clear all')}
              </button>
            )}
          </div>
        </>
      )}

      {loadError ? (
        <div className="void" role="alert" style={{ marginTop: 32 }}>
          <h4>{l('Impossible de charger les enchères', 'Auctions could not be loaded')}</h4>
          <p>{l('Réessaie dans un instant.', 'Try again in a moment.')}</p>
          <button type="button" className="btn f" onClick={() => setRefresh((count) => count + 1)}>
            {l('Réessayer', 'Try again')}
          </button>
        </div>
      ) : !ready ? (
        <p role="status" className="dim" style={{ minHeight: '50vh', paddingTop: 32 }}>
          {l('Chargement des enchères…', 'Loading auctions…')}
        </p>
      ) : auctions.length === 0 ? (
        <div className="void" style={{ marginTop: isFiltered ? 0 : 40 }}>
          {isFiltered && hasAuctions ? (
            <>
              <h4>{l('Aucune enchère ne correspond', 'No auction matches')}</h4>
              <p>
                {l(
                  'Efface ta recherche et tes filtres pour revoir toutes les enchères.',
                  'Clear your search and filters to see every auction.'
                )}
              </p>
              <button type="button" className="btn f" onClick={clearAll}>
                {l('Tout effacer', 'Clear all')}
              </button>
            </>
          ) : (
            <>
              <h2 style={{ fontSize: 'clamp(40px, 5vw, 80px)', marginBottom: 14 }}>
                {l('Prochaine vente bientôt', 'Next sale soon')}
              </h2>
              <p>
                {l(
                  'Aucun beat n’est aux enchères pour le moment. Suis un beatmaker pour être prévenu de ses sorties.',
                  'No beat is up for auction right now. Follow a beatmaker to hear about new releases.'
                )}
              </p>
              <div className="acts">
                <Link className="btn f" href="/producers">
                  {l('Choisir un beatmaker', 'Pick a beatmaker')}
                </Link>
                <Link className="btn" href="/faq">
                  {l('Comment ça marche', 'How it works')}
                </Link>
              </div>
            </>
          )}
        </div>
      ) : (
        <div className={loading ? 'off' : undefined} aria-busy={loading}>
          {auctions.map((auction) => {
            const { beat } = auction
            const { title, producer } = names(auction)
            const left = new Date(auction.endTime).getTime() - now
            const playing = playingId === beat.id
            const count = auction.totalBids
            return (
              <article className="sr" key={auction.id}>
                <button
                  type="button"
                  className="pic2"
                  disabled={!beat.audioUrl}
                  aria-label={`${playing ? l('Mettre en pause', 'Pause') : l('Écouter', 'Play')} ${title}`}
                  onClick={() => togglePlay(beat.id, beat.audioUrl, title, producer, tracks)}
                >
                  <BeatSleeve
                    id={beat.id}
                    title={title}
                    bpm={beat.bpm}
                    image={beat.coverImage}
                    sizes="150px"
                  />
                  {beat.audioUrl && <PlayIcon playing={playing} />}
                </button>
                <div>
                  <h2 className="n">
                    <Link className="tl" href={`/auction/${auction.id}`}>
                      {title}
                    </Link>
                  </h2>
                  <p>
                    <Link className="tl" href={`/producer/${beat.producer.id}`}>
                      {producer}
                    </Link>
                    <span className="dim">
                      , {[beat.genre, `${beat.bpm} BPM`, beat.key].filter(Boolean).join(', ')}
                    </span>
                  </p>
                  <p className="dim">
                    {l('Licence', 'Licence')} {getLicenseDetails(auction.licenseType).label},{' '}
                    {count
                      ? `${count} ${l(count > 1 ? 'mises' : 'mise', count > 1 ? 'bids' : 'bid')}`
                      : l('aucune mise pour le moment', 'no bids yet')}
                  </p>
                </div>
                <div className="pv">
                  <div className="v">{money(auction.currentBid)}</div>
                  <div className="num">
                    {left > 0 ? formatTimeLeft(left, fr) : l('Terminée', 'Ended')}
                  </div>
                </div>
                <HomeBidForm
                  auction={auction}
                  ended={left <= 0}
                  signedIn={status === 'authenticated'}
                  fr={fr}
                  money={money}
                  onLogin={() => router.push('/login')}
                  onBidPlaced={bidPlaced}
                  onRefresh={refreshAuction}
                />
                <div className="fav">
                  <LikeButton
                    beatId={beat.id}
                    initialCount={beat._count.likes}
                    size="sm"
                    showCount={false}
                  />
                </div>
              </article>
            )
          })}
        </div>
      )}

      {ready && !loadError && totalPages > 1 && (
        <nav className="pgn" aria-label="Pagination">
          <button
            type="button"
            className="btn"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            {l('Précédent', 'Previous')}
          </button>
          <span className="num">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            className="btn"
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            {l('Suivant', 'Next')}
          </button>
        </nav>
      )}
    </>
  )
}

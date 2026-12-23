'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import Header from '@/components/layout/Header'
import BeatSleeve from '@/components/ui/BeatSleeve'
import BeatWave from '@/components/ui/BeatWave'
import PlayIcon from '@/components/ui/PlayIcon'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'
import { getLowestOfferPrice, type DirectLicense, type DirectOffer } from '@/lib/direct-offers'
import { LICENSE_DETAILS } from '@/lib/licenses'

interface DirectBeat {
  id: string
  title: string
  genre: string
  bpm: number
  key: string | null
  mood: string | null
  coverImage: string | null
  audioUrl: string | null
  producer: { id: string; name: string; displayName: string | null }
  offers: DirectOffer[]
}

const TEMPOS: { id: string; fr: string; en: string; min: number; max: number }[] = [
  { id: 'lent', fr: 'Moins de 90 BPM', en: 'Under 90 BPM', min: 0, max: 89 },
  { id: 'modere', fr: '90 à 119 BPM', en: '90 to 119 BPM', min: 90, max: 119 },
  { id: 'rapide', fr: '120 à 149 BPM', en: '120 to 149 BPM', min: 120, max: 149 },
  { id: 'tres-rapide', fr: '150 BPM et plus', en: '150 BPM and over', min: 150, max: 999 },
]

const simplify = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

export default function NouveautesClient() {
  const { locale } = useTranslation()
  const { playingId, togglePlay } = usePublicPreview()
  const [beats, setBeats] = useState<DirectBeat[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [genre, setGenre] = useState('')
  const [tempo, setTempo] = useState('')
  const [key, setKey] = useState('')
  const [license, setLicense] = useState<DirectLicense | ''>('')
  const [sort, setSort] = useState('new')
  const [showFilters, setShowFilters] = useState(false)

  const fr = locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const money = (amount: number) =>
    new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount)

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const response = await fetch('/api/nouveautes')
      if (!response.ok) throw new Error()
      const data = await response.json()
      setBeats(data.beats ?? [])
    } catch {
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const all = (beats ?? []).map((beat) => {
    const producer = beat.producer.displayName || beat.producer.name
    return { ...beat, producerName: producer, title: cleanBeatTitle(beat.title, producer) }
  })
  // Avec un filtre de licence, le prix affiché est celui de cette licence.
  const priceOf = (beat: DirectBeat) =>
    (license
      ? beat.offers.find(({ type }) => type === license)?.price
      : getLowestOfferPrice(beat.offers)) ?? 0
  const words = simplify(query).split(/\s+/).filter(Boolean)
  const range = TEMPOS.find(({ id }) => id === tempo)
  const visible = all
    .filter((beat) => {
      const text = simplify(
        [beat.title, beat.producerName, beat.genre, beat.mood, beat.key, beat.bpm].join(' ')
      )
      return (
        words.every((word) => text.includes(word)) &&
        (!genre || beat.genre === genre) &&
        (!range || (beat.bpm >= range.min && beat.bpm <= range.max)) &&
        (!key || beat.key === key) &&
        (!license || beat.offers.some(({ type }) => type === license))
      )
    })
    .sort((a, b) =>
      sort === 'asc'
        ? priceOf(a) - priceOf(b)
        : sort === 'desc'
          ? priceOf(b) - priceOf(a)
          : sort === 'bpm'
            ? a.bpm - b.bpm
            : 0
    )

  const genres = [...new Set(all.map((beat) => beat.genre))]
  const keys = [...new Set(all.flatMap((beat) => (beat.key ? [beat.key] : [])))].sort()
  const filterCount = [tempo, key, license].filter(Boolean).length
  const isFiltered = Boolean(query.trim() || genre || filterCount)
  const clearAll = () => {
    setQuery('')
    setGenre('')
    setTempo('')
    setKey('')
    setLicense('')
  }

  const tracks = visible.flatMap((beat) =>
    beat.audioUrl
      ? [{ id: beat.id, url: beat.audioUrl, title: beat.title, producer: beat.producerName }]
      : []
  )
  const play = (id: string) => {
    const track = tracks.find((item) => item.id === id)
    if (track) togglePlay(track.id, track.url, track.title, track.producer, tracks)
  }

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="w page-end">
        <h1 className="ttl">{l('Achat direct', 'Buy now')}</h1>
        <p className="lead">
          {l(
            'Le prix est fixé par le beatmaker. Tu écoutes, tu choisis ta licence, tu paies. Pas besoin de compte.',
            'The beatmaker sets the price. Listen, pick your licence, pay. No account needed.'
          )}
        </p>
        <nav className="lks" aria-label={l('Voir aussi', 'See also')}>
          <Link className="txt" href="/marketplace">
            {l('Les enchères', 'Auctions')}
          </Link>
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
        </nav>

        {loadError ? (
          <div className="void" role="alert" style={{ marginTop: 40 }}>
            <h4>{l('Impossible de charger les beats', 'Beats could not be loaded')}</h4>
            <p>{l('Réessaie dans un instant.', 'Try again in a moment.')}</p>
            <button type="button" className="btn f" onClick={() => void load()}>
              {l('Réessayer', 'Try again')}
            </button>
          </div>
        ) : !beats ? (
          <p role="status" className="dim" style={{ minHeight: '50vh', paddingTop: 40 }}>
            {l('Chargement des beats…', 'Loading beats…')}
          </p>
        ) : beats.length === 0 ? (
          <div className="void" style={{ marginTop: 40 }}>
            <h2 style={{ fontSize: 'clamp(40px, 5vw, 80px)', marginBottom: 14 }}>
              {l('Les prochains beats arrivent', 'More beats on the way')}
            </h2>
            <p>
              {l(
                'Rien en achat direct pour le moment. L’équipe valide chaque prod avant de la mettre en vente.',
                'Nothing to buy right now. The team checks every beat before it goes on sale.'
              )}
            </p>
            <div className="acts">
              <Link className="btn f" href="/producers">
                {l('Choisir un beatmaker', 'Pick a beatmaker')}
              </Link>
              <Link className="btn" href="/marketplace">
                {l('Voir les enchères', 'See the auctions')}
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="bar">
              <div className="qf" role="search">
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={l(
                    'Un titre, un style, un beatmaker',
                    'A title, a style, a beatmaker'
                  )}
                  aria-label={l('Rechercher dans l’achat direct', 'Search beats to buy now')}
                />
              </div>
              <div className="r">
                <button
                  type="button"
                  className="txt"
                  aria-expanded={showFilters}
                  aria-controls="direct-filters"
                  onClick={() => setShowFilters(!showFilters)}
                >
                  {l('Filtres', 'Filters')}
                  {filterCount > 0 && ` (${filterCount})`}
                </button>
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

            {genres.length > 1 && (
              <div
                className="tabs"
                role="group"
                aria-label={l('Filtrer par style', 'Filter by style')}
              >
                {['', ...genres].map((name) => (
                  <button
                    type="button"
                    key={name || 'all'}
                    className={`tb${genre === name ? ' on' : ''}`}
                    aria-pressed={genre === name}
                    onClick={() => setGenre(name)}
                  >
                    {name || l('Tous', 'All')}
                  </button>
                ))}
              </div>
            )}

            {showFilters && (
              <div className="fl" id="direct-filters">
                <label>
                  Tempo
                  <select
                    className="sel"
                    value={tempo}
                    onChange={(event) => setTempo(event.target.value)}
                  >
                    <option value="">{l('Tous', 'All')}</option>
                    {TEMPOS.map((item) => (
                      <option key={item.id} value={item.id}>
                        {fr ? item.fr : item.en}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {l('Tonalité', 'Key')}
                  <select
                    className="sel"
                    value={key}
                    onChange={(event) => setKey(event.target.value)}
                  >
                    <option value="">{l('Toutes', 'All')}</option>
                    {keys.map((name) => (
                      <option key={name}>{name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {l('Licence', 'Licence')}
                  <select
                    className="sel"
                    value={license}
                    onChange={(event) => setLicense(event.target.value as DirectLicense | '')}
                  >
                    <option value="">{l('Toutes', 'All')}</option>
                    {(['BASIC', 'PREMIUM', 'EXCLUSIVE'] as const).map((type) => (
                      <option key={type} value={type}>
                        {LICENSE_DETAILS[type].label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="cnt" aria-live="polite">
              <span>
                {visible.length} {visible.length > 1 ? 'beats' : 'beat'}
              </span>
              {isFiltered && (
                <button type="button" className="txt" onClick={clearAll}>
                  {l('Tout effacer', 'Clear all')}
                </button>
              )}
            </div>

            {visible.length === 0 && (
              <div className="void">
                <h4>{l('Aucun beat ne correspond', 'No beat matches')}</h4>
                <p>
                  {l(
                    'Essaie un autre mot ou efface les filtres.',
                    'Try another word or clear the filters.'
                  )}
                </p>
              </div>
            )}
            {visible.map((beat) => {
              const href = `/beat/${beat.id}`
              const playing = playingId === beat.id
              const price = money(priceOf(beat))
              return (
                <div
                  className={`row${playing ? ' pl' : ''}`}
                  key={beat.id}
                  onClick={(event) => {
                    if (!(event.target as HTMLElement).closest('a, button')) play(beat.id)
                  }}
                >
                  <button
                    type="button"
                    className="ix"
                    disabled={!beat.audioUrl}
                    onClick={() => play(beat.id)}
                    aria-label={`${playing ? l('Mettre en pause', 'Pause') : l('Écouter', 'Play')} ${beat.title}`}
                  >
                    {beat.audioUrl && <PlayIcon playing={playing} />}
                  </button>
                  <BeatSleeve
                    id={beat.id}
                    title={beat.title}
                    bpm={beat.bpm}
                    image={beat.coverImage}
                    sizes="64px"
                  />
                  <div className="t">
                    <b>
                      <Link className="tl" href={href}>
                        {beat.title}
                      </Link>
                    </b>
                    <span>
                      <Link className="tl" href={`/producer/${beat.producer.id}`}>
                        {beat.producerName}
                      </Link>
                    </span>
                  </div>
                  <span className="g dim">
                    {[beat.genre, `${beat.bpm} BPM`, beat.key].filter(Boolean).join(', ')}
                  </span>
                  <BeatWave id={beat.id} bars={55} onStart={() => play(beat.id)} />
                  <div className="q num">
                    {!license && beat.offers.length > 1 && <small>{l('dès', 'from')} </small>}
                    {price}
                  </div>
                  <div className="act">
                    <Link
                      className="btn s"
                      href={href}
                      aria-label={`${l('Acheter', 'Buy')} ${beat.title}`}
                    >
                      {l('Acheter', 'Buy')}
                      <span className="pz num">&nbsp;{price}</span>
                    </Link>
                  </div>
                </div>
              )
            })}
          </>
        )}
      </main>
    </div>
  )
}

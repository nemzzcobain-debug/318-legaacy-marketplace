'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Header from '@/components/layout/Header'
import ReviewSection from '@/components/reviews/ReviewSection'
import BeatSleeve from '@/components/ui/BeatSleeve'
import BeatWave from '@/components/ui/BeatWave'
import FollowButton from '@/components/ui/FollowButton'
import MakerFace from '@/components/ui/MakerFace'
import PlayIcon from '@/components/ui/PlayIcon'
import ReportButton from '@/components/ui/ReportButton'
import ShareButton from '@/components/ui/ShareButton'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'
import { formatTimeLeft } from '@/lib/time-left'

interface ProfileBeat {
  id: string
  title: string
  genre: string
  bpm: number
  key: string | null
  audioUrl: string | null
  coverImage: string | null
  status: string
  price: number | null
  auctions: { id: string; currentBid: number; totalBids: number; endTime: string }[]
}

interface ProducerProfile {
  id: string
  name: string
  displayName: string | null
  avatar: string | null
  bio: string | null
  producerBio: string | null
  producerStatus: string | null
  rating: number
  beats: ProfileBeat[]
  stats: { totalPlays: number; totalFollowers: number; memberSince: string }
}

// En dessous de ce seuil, on n'affiche pas les compteurs (pas de « 3 écoutes » qui dessert).
const MIN_VISIBLE_PLAYS = 20

const BEAT_STATUS: Record<string, [string, string]> = {
  DRAFT: ['Brouillon', 'Draft'],
  PENDING: ['En attente de validation', 'Awaiting approval'],
  REJECTED: ['Refusé', 'Rejected'],
}

export default function ProducerClient({ producerId }: { producerId: string }) {
  const isAdminPreview = useSearchParams().get('from') === 'admin'
  const { data: session } = useSession()
  const { locale } = useTranslation()
  const { playingId, togglePlay } = usePublicPreview()
  const [producer, setProducer] = useState<ProducerProfile | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading')
  const [followers, setFollowers] = useState(0)
  const [now, setNow] = useState(0)

  const fr = locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const money = (amount: number) =>
    new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount)

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/producers/${producerId}`)
      if (response.status === 404) return setState('missing')
      if (!response.ok) throw new Error()
      const data = (await response.json()) as ProducerProfile
      setProducer(data)
      setFollowers(data.stats.totalFollowers)
      setState('ready')
    } catch {
      setState('error')
    }
  }, [producerId])

  useEffect(() => {
    void load()
    setNow(Date.now())
    const clock = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(clock)
  }, [load])

  const backHref = isAdminPreview ? '/admin?tab=producers' : '/producers'
  const backLabel = isAdminPreview
    ? l('Retour aux candidatures', 'Back to applications')
    : l('Tous les beatmakers', 'All beatmakers')

  if (!producer) {
    return (
      <div className="s3 page">
        <Header />
        <main id="main-content" className="w page-end">
          {state === 'loading' ? (
            <p role="status" className="dim" style={{ paddingTop: 40 }}>
              {l('Chargement du profil…', 'Loading the profile…')}
            </p>
          ) : (
            <div className="void" style={{ marginTop: 40 }}>
              <h1 className="ttl" style={{ paddingTop: 0 }}>
                {state === 'missing'
                  ? l('Beatmaker introuvable', 'Beatmaker not found')
                  : l('Profil indisponible', 'Profile unavailable')}
              </h1>
              {state === 'missing' ? (
                <Link className="btn f" href={backHref}>
                  {backLabel}
                </Link>
              ) : (
                <button type="button" className="btn f" onClick={() => void load()}>
                  {l('Réessayer', 'Try again')}
                </button>
              )}
            </div>
          )}
        </main>
      </div>
    )
  }

  const name = producer.displayName || producer.name
  const bio = producer.producerBio || producer.bio
  const isOwner = session?.user?.id === producer.id
  const beats = producer.beats.map((beat) => ({
    ...beat,
    title: cleanBeatTitle(beat.title, name),
  }))
  const auctioned = beats.filter((beat) => beat.auctions.length > 0)
  const others = beats.filter((beat) => beat.auctions.length === 0)
  const styles = [...new Set(beats.map((beat) => beat.genre))].slice(0, 4)
  const tracks = [...auctioned, ...others].flatMap((beat) =>
    beat.audioUrl ? [{ id: beat.id, url: beat.audioUrl, title: beat.title, producer: name }] : []
  )
  const play = (id: string) => {
    const track = tracks.find((item) => item.id === id)
    if (track) togglePlay(track.id, track.url, track.title, track.producer, tracks)
  }
  const playLabel = (id: string, title: string) =>
    `${playingId === id ? l('Mettre en pause', 'Pause') : l('Écouter', 'Play')} ${title}`
  const meta = (beat: ProfileBeat) =>
    [beat.genre, `${beat.bpm} BPM`, beat.key].filter(Boolean).join(', ')
  const first = tracks[0]
  const onSale = beats.filter(({ status }) => status === 'ACTIVE').length

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="page-end">
        <div className="crumb w">
          <Link className="txt" href={backHref}>
            {backLabel}
          </Link>
          <div className="tools">
            <ShareButton
              url={`/producer/${producer.id}`}
              title={`${name} - Beatmaker sur 318 LEGAACY`}
              description={`Découvre les beats de ${name} sur 318 LEGAACY Marketplace`}
            />
            {!isOwner && <ReportButton type="USER" targetUserId={producer.id} />}
          </div>
        </div>

        <article className="lot">
          <div className="pic">
            <MakerFace
              name={name}
              avatar={producer.avatar}
              alt={name}
              sizes="(max-width: 680px) 100vw, 45vw"
              priority
            />
          </div>
          <div className="inf">
            <div>
              <span>
                {producer.producerStatus === 'APPROVED'
                  ? l('Beatmaker vérifié par 318', 'Beatmaker verified by 318')
                  : producer.producerStatus === 'REJECTED'
                    ? l(
                        'Aperçu privé : candidature refusée',
                        'Private preview: application rejected'
                      )
                    : producer.producerStatus === 'SUSPENDED'
                      ? l('Aperçu privé : compte suspendu', 'Private preview: account suspended')
                      : l(
                          'Aperçu privé : en attente de validation',
                          'Private preview: under review'
                        )}
              </span>
              <h1 className={name.length > 14 ? 'long' : undefined}>{name}</h1>
              {styles.length > 0 && <p className="dim">{styles.join(', ')}</p>}
              {bio && (
                <p className="lead" style={{ whiteSpace: 'pre-line', marginTop: 16 }}>
                  {bio}
                </p>
              )}
            </div>
            {first && (
              <div>
                <p style={{ marginBottom: 12 }}>
                  {l('À écouter en premier', 'Start here')} : {first.title}
                </p>
                <div className="wv">
                  <button
                    type="button"
                    className="pb"
                    onClick={() => play(first.id)}
                    aria-label={playLabel(first.id, first.title)}
                  >
                    <PlayIcon playing={playingId === first.id} />
                  </button>
                  <BeatWave id={first.id} bars={110} onStart={() => play(first.id)} />
                </div>
              </div>
            )}
            <dl className="facts">
              {onSale > 0 && (
                <div>
                  <dt>{l('Beats en vente', 'Beats for sale')}</dt>
                  <dd className="num">{onSale}</dd>
                </div>
              )}
              {followers > 0 && (
                <div>
                  <dt>{l('Abonnés', 'Followers')}</dt>
                  <dd className="num">{followers}</dd>
                </div>
              )}
              {producer.stats.totalPlays >= MIN_VISIBLE_PLAYS && (
                <div>
                  <dt>{l('Écoutes', 'Plays')}</dt>
                  <dd className="num">
                    {producer.stats.totalPlays.toLocaleString(fr ? 'fr-FR' : 'en-GB')}
                  </dd>
                </div>
              )}
              {producer.rating > 0 && (
                <div>
                  <dt>{l('Note', 'Rating')}</dt>
                  <dd className="num">
                    {producer.rating.toFixed(1).replace('.', fr ? ',' : '.')} / 5
                  </dd>
                </div>
              )}
              <div>
                <dt>{l('Membre depuis', 'Member since')}</dt>
                <dd>
                  {new Date(producer.stats.memberSince).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </dd>
              </div>
            </dl>
            <div className="alt" style={{ marginTop: 0 }}>
              {isOwner ? (
                <>
                  <Link className="btn f" href="/profile/edit">
                    {l('Modifier mon profil', 'Edit my profile')}
                  </Link>
                  <Link className="btn" href="/producers/upload">
                    {l('Uploader un beat', 'Upload a beat')}
                  </Link>
                </>
              ) : (
                <>
                  <FollowButton producerId={producer.id} onCount={setFollowers} />
                  <Link className="btn" href={`/messages?to=${producer.id}`}>
                    {l('Contacter', 'Message')}
                  </Link>
                </>
              )}
            </div>
          </div>
        </article>

        {auctioned.length > 0 && (
          <section className="sec w">
            <div className="st">
              <h2>{l('Aux enchères', 'Up for auction')}</h2>
            </div>
            {auctioned.map((beat) => {
              const auction = beat.auctions[0]
              const left = new Date(auction.endTime).getTime() - now
              return (
                <article className="sr" key={beat.id}>
                  <button
                    type="button"
                    className="pic2"
                    disabled={!beat.audioUrl}
                    onClick={() => play(beat.id)}
                    aria-label={playLabel(beat.id, beat.title)}
                  >
                    <BeatSleeve
                      id={beat.id}
                      title={beat.title}
                      bpm={beat.bpm}
                      image={beat.coverImage}
                      sizes="150px"
                    />
                    {beat.audioUrl && <PlayIcon playing={playingId === beat.id} />}
                  </button>
                  <div>
                    <h3 className="n">
                      <Link className="tl" href={`/auction/${auction.id}`}>
                        {beat.title}
                      </Link>
                    </h3>
                    <p className="dim">{meta(beat)}</p>
                    <p className="dim">
                      {auction.totalBids
                        ? `${auction.totalBids} ${l(auction.totalBids > 1 ? 'mises' : 'mise', auction.totalBids > 1 ? 'bids' : 'bid')}`
                        : l('Aucune mise pour le moment', 'No bids yet')}
                    </p>
                  </div>
                  <div className="pv">
                    <div className="v">{money(auction.currentBid)}</div>
                    <div className="num">
                      {left > 0 ? formatTimeLeft(left, fr) : l('Terminée', 'Ended')}
                    </div>
                  </div>
                  <div className="bw">
                    <Link className="btn b" href={`/auction/${auction.id}`}>
                      {l('Enchérir', 'Bid')}
                    </Link>
                  </div>
                </article>
              )
            })}
          </section>
        )}

        {(others.length > 0 || auctioned.length === 0) && (
          <section className="sec w">
            <div className="st">
              <h2>{l('Ses beats', 'Beats')}</h2>
            </div>
            {others.length === 0 && (
              <div className="void">
                <h4>{l('Aucun beat en vente pour le moment', 'No beats for sale right now')}</h4>
                {!isOwner && (
                  <p>
                    {l(
                      `Suis ${name} pour être prévenu de ses prochaines sorties.`,
                      `Follow ${name} to hear about new releases.`
                    )}
                  </p>
                )}
              </div>
            )}
            {others.map((beat) => {
              const isPublic = beat.status === 'ACTIVE'
              const href = `/beat/${beat.id}`
              const status = BEAT_STATUS[beat.status]
              return (
                <div
                  className={`row${playingId === beat.id ? ' pl' : ''}`}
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
                    aria-label={playLabel(beat.id, beat.title)}
                  >
                    {beat.audioUrl && <PlayIcon playing={playingId === beat.id} />}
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
                      {isPublic ? (
                        <Link className="tl" href={href}>
                          {beat.title}
                        </Link>
                      ) : (
                        beat.title
                      )}
                    </b>
                    {isPublic ? (
                      <span className="sm">{meta(beat)}</span>
                    ) : (
                      <span>{status ? l(...status) : beat.status}</span>
                    )}
                  </div>
                  <span className="g dim">{meta(beat)}</span>
                  <BeatWave id={beat.id} bars={55} onStart={() => play(beat.id)} />
                  <div className="q num">
                    {isPublic && beat.price !== null && (
                      <>
                        <small>{l('dès', 'from')}</small> {money(beat.price)}
                      </>
                    )}
                  </div>
                  <div className="act">
                    {isPublic && (
                      <Link
                        className="btn s"
                        href={href}
                        aria-label={`${l('Voir', 'See')} ${beat.title}`}
                      >
                        {beat.price !== null ? l('Acheter', 'Buy') : l('Voir', 'See')}
                        {beat.price !== null && (
                          <span className="pz num">&nbsp;{money(beat.price)}</span>
                        )}
                      </Link>
                    )}
                  </div>
                </div>
              )
            })}
          </section>
        )}

        <ReviewSection producerId={producer.id} producerName={name} fr={fr} />
      </main>
    </div>
  )
}

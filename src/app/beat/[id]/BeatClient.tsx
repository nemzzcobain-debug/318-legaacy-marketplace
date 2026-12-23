'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import Header from '@/components/layout/Header'
import BeatSleeve from '@/components/ui/BeatSleeve'
import BeatWave from '@/components/ui/BeatWave'
import PlayIcon from '@/components/ui/PlayIcon'
import ShareButton from '@/components/ui/ShareButton'
import { usePublicPreview } from '@/contexts/PublicPreviewContext'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'
import { LICENSE_DETAILS } from '@/lib/licenses'
import type { PublicBeat, PublicLicense } from '@/lib/public-beat'
import { getLicensedAudioFormats, PUBLIC_LICENSE_RIGHTS } from '@/lib/public-license-summary'

// En dessous de ce seuil, on n'affiche pas le compteur (pas de « 3 écoutes » qui dessert).
const MIN_VISIBLE_PLAYS = 20

type Translate = (french: string, english: string) => string
interface PanelProps {
  beat: PublicBeat
  l: Translate
  fr: boolean
  money: (amount: number) => string
}

function PurchasePanel({ beat, l, fr, money }: PanelProps) {
  const { data: session } = useSession()
  const router = useRouter()
  const [selected, setSelected] = useState<PublicLicense | null>(beat.offers[0]?.type ?? null)
  const [showGuestForm, setShowGuestForm] = useState(false)
  const [guestEmail, setGuestEmail] = useState('')
  const [purchasing, setPurchasing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const date = (iso: string) =>
    new Date(iso).toLocaleString(fr ? 'fr-FR' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Paris',
    })

  const auction = beat.liveAuction ?? beat.upcomingAuction
  if (auction) {
    const live = beat.liveAuction
    return (
      <div>
        <div className="pr" style={{ marginBottom: 24 }}>
          <div>
            <span className="dim" style={{ display: 'block', marginBottom: 14 }}>
              {live ? l('Mise actuelle', 'Current bid') : l('Prix de départ', 'Starting price')}
            </span>
            <div className="p">
              {money(live ? live.currentBid : (beat.upcomingAuction?.startPrice ?? 0))}
            </div>
          </div>
        </div>
        <p style={{ marginBottom: 16 }}>
          {live
            ? `${l('L’enchère se termine le', 'The auction ends on')} ${date(live.endTime)}.`
            : `${l('L’enchère ouvre le', 'The auction opens on')} ${date(beat.upcomingAuction!.startTime)}.`}
        </p>
        <Link className={`btn ${live ? 'b' : 'f'}`} href={`/auction/${auction.id}`}>
          {live
            ? l('Enchérir sur ce beat', 'Bid on this beat')
            : l('Voir l’enchère', 'See the auction')}
        </Link>
        {live?.buyNowPrice ? (
          <p className="note">
            {l('Achat immédiat possible à', 'Buy it now for')} {money(live.buyNowPrice)}.
          </p>
        ) : null}
      </div>
    )
  }

  const selectedOffer = beat.offers.find((offer) => offer.type === selected) ?? beat.offers[0]
  if (!selectedOffer) {
    return (
      <div>
        <p style={{ marginBottom: 16 }}>
          {l(
            'Ce beat n’est pas disponible à l’achat pour le moment.',
            'This beat is not available for purchase right now.'
          )}
        </p>
        <Link className="btn f" href={`/producer/${beat.producer.id}`}>
          {l('Voir les autres beats de', 'More beats by')} {beat.producer.name}
        </Link>
      </div>
    )
  }

  const handlePurchase = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)

    if (!session?.user) {
      if (!showGuestForm) {
        setShowGuestForm(true)
        return
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim())) {
        setError(l('Entre une adresse email valide.', 'Enter a valid email address.'))
        return
      }
    }

    setPurchasing(true)
    try {
      const payload: Record<string, string> = { licenseType: selectedOffer.type }
      if (!session?.user) payload.guestEmail = guestEmail.trim()

      const response = await fetch(`/api/beats/${beat.id}/purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || l("Erreur lors de l'achat", 'Purchase failed'))
        return
      }

      // Le secret de paiement ne passe jamais dans l'URL.
      sessionStorage.setItem(`checkout_cs_${beat.id}`, data.clientSecret)
      router.push(
        `/checkout/beat/${beat.id}?pi=${data.paymentIntentId}&license=${selectedOffer.type}&price=${data.finalPrice}&title=${encodeURIComponent(data.beatTitle)}`
      )
    } catch {
      setError(l('Erreur de connexion', 'Connection error'))
    } finally {
      setPurchasing(false)
    }
  }

  return (
    <form onSubmit={handlePurchase} noValidate>
      <div role="group" aria-label={l('Choisis ta licence', 'Choose your licence')}>
        {beat.offers.map((offer) => {
          const files = getLicensedAudioFormats(beat.audioFormats, offer.type)
          return (
            <button
              key={offer.type}
              type="button"
              className="li"
              aria-pressed={offer.type === selectedOffer.type}
              onClick={() => setSelected(offer.type)}
            >
              <span>
                <b>{LICENSE_DETAILS[offer.type].label}</b>
                <small>
                  {files.length > 0 && `${files.join(', ')}. `}
                  {PUBLIC_LICENSE_RIGHTS[offer.type]}
                </small>
              </span>
              <em className="num">{money(offer.price)}</em>
            </button>
          )
        })}
      </div>

      {showGuestForm && !session?.user && (
        <>
          <label className="em">
            {l(
              'Ton email, pour recevoir les fichiers et le contrat',
              'Your email, to receive the files and the contract'
            )}
            <input
              type="email"
              autoComplete="email"
              autoFocus
              value={guestEmail}
              onChange={(event) => setGuestEmail(event.target.value)}
              placeholder="nom@exemple.fr"
            />
          </label>
          <p className="note">
            {l('Déjà un compte ?', 'Already have an account?')}{' '}
            <Link className="txt" href="/login">
              {l('Connecte-toi', 'Log in')}
            </Link>
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="err">
          {error}
        </p>
      )}

      <div className="alt" style={{ marginTop: 20 }}>
        <button type="submit" className="btn f" disabled={purchasing}>
          {purchasing
            ? l('Un instant…', 'One moment…')
            : `${l('Acheter pour', 'Buy for')} ${money(selectedOffer.price)}`}
        </button>
        <span className="dim">
          {l('Paiement par carte, contrat inclus.', 'Card payment, contract included.')}
        </span>
      </div>
      {selectedOffer.type === 'EXCLUSIVE' && (
        <p className="note">
          {l(
            'Les licences non exclusives déjà accordées restent valables.',
            'Non-exclusive licences already granted remain valid.'
          )}
        </p>
      )}
    </form>
  )
}

export default function BeatClient({ beat }: { beat: PublicBeat }) {
  const { locale } = useTranslation()
  const { playingId, togglePlay } = usePublicPreview()
  const fr = locale === 'fr'
  const l: Translate = (french, english) => (fr ? french : english)
  const money = (amount: number) =>
    new Intl.NumberFormat(fr ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    }).format(amount)

  const title = cleanBeatTitle(beat.title, beat.producer.name)
  const playing = playingId === beat.id
  const play = () => {
    if (beat.previewUrl) togglePlay(beat.id, beat.previewUrl, title, beat.producer.name)
  }
  const auction = beat.liveAuction ?? beat.upcomingAuction
  const auctionLicense = auction?.licenseType
  const auctionFiles = auctionLicense
    ? getLicensedAudioFormats(beat.audioFormats, auctionLicense)
    : []
  const status = beat.liveAuction
    ? l('Aux enchères maintenant', 'Up for auction now')
    : beat.upcomingAuction
      ? l('Enchère programmée', 'Scheduled auction')
      : beat.offers.length > 0
        ? l('En achat direct', 'Buy now')
        : l('Indisponible', 'Unavailable')

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="page-end">
        <div className="crumb w">
          <Link className="txt" href="/nouveautes">
            {l('Tous les beats en achat direct', 'All beats to buy now')}
          </Link>
          <div className="tools">
            <ShareButton
              url={`/beat/${beat.id}`}
              title={`${title} - 318 LEGAACY`}
              description={`« ${title} » par ${beat.producer.name} sur 318 LEGAACY Marketplace`}
            />
          </div>
        </div>

        <article className="lot">
          <div className="pic">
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
              <span>{status}</span>
              <h1 className={title.length > 22 ? 'long' : undefined}>{title}</h1>
              <p>
                <Link className="txt" href={`/producer/${beat.producer.id}`}>
                  {beat.producer.name}
                </Link>
                <span className="dim">
                  ,{' '}
                  {[beat.genre, beat.bpm ? `${beat.bpm} BPM` : null, beat.key, beat.mood]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </p>
            </div>
            {beat.previewUrl && (
              <div>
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
                {beat.previewIsExcerpt && (
                  <p className="note">
                    {l(
                      'Extrait de 60 secondes. Tu reçois le fichier complet après l’achat.',
                      '60-second preview. You receive the full file after purchase.'
                    )}
                  </p>
                )}
              </div>
            )}
            <PurchasePanel beat={beat} l={l} fr={fr} money={money} />
          </div>
        </article>

        <div className="sec w two">
          {auctionLicense && (
            <section>
              <div className="st">
                <h2>{l('Ce que tu gagnes', 'What you win')}</h2>
              </div>
              <dl className="facts">
                <div>
                  <dt>{l('Licence', 'Licence')}</dt>
                  <dd>
                    {LICENSE_DETAILS[auctionLicense].label}. {PUBLIC_LICENSE_RIGHTS[auctionLicense]}
                    .
                  </dd>
                </div>
                <div>
                  <dt>{l('Fichiers', 'Files')}</dt>
                  <dd>
                    {auctionFiles.length
                      ? auctionFiles.join(', ')
                      : l('Non renseignés', 'Not specified')}
                  </dd>
                </div>
              </dl>
            </section>
          )}
          <section>
            <div className="st">
              <h2>{l('À propos du beat', 'About the beat')}</h2>
            </div>
            {beat.description && (
              <p className="lead" style={{ whiteSpace: 'pre-line', marginBottom: 20 }}>
                {beat.description}
              </p>
            )}
            <dl className="facts">
              <div>
                <dt>{l('Style', 'Style')}</dt>
                <dd>{beat.genre}</dd>
              </div>
              {beat.bpm > 0 && (
                <div>
                  <dt>Tempo</dt>
                  <dd>{beat.bpm} BPM</dd>
                </div>
              )}
              {beat.key && (
                <div>
                  <dt>{l('Tonalité', 'Key')}</dt>
                  <dd>{beat.key}</dd>
                </div>
              )}
              {beat.mood && (
                <div>
                  <dt>{l('Ambiance', 'Mood')}</dt>
                  <dd>{beat.mood}</dd>
                </div>
              )}
              {beat.plays >= MIN_VISIBLE_PLAYS && (
                <div>
                  <dt>{l('Écoutes', 'Plays')}</dt>
                  <dd>{beat.plays.toLocaleString(fr ? 'fr-FR' : 'en-GB')}</dd>
                </div>
              )}
              {beat.tags.length > 0 && (
                <div>
                  <dt>{l('Mots-clés', 'Tags')}</dt>
                  <dd>{beat.tags.join(', ')}</dd>
                </div>
              )}
            </dl>
          </section>
          {!auction && (
            <section>
              <div className="st">
                <h2>{l('Après ton achat', 'After you buy')}</h2>
              </div>
              <dl className="facts">
                <div>
                  <dt>{l('Paiement', 'Payment')}</dt>
                  <dd>{l('Par carte, sécurisé par Stripe.', 'By card, secured by Stripe.')}</dd>
                </div>
                <div>
                  <dt>{l('Livraison', 'Delivery')}</dt>
                  <dd>
                    {l(
                      'Les fichiers et le contrat de licence arrivent par email.',
                      'The files and the licence contract arrive by email.'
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
                <div>
                  <dt>{l('Compte', 'Account')}</dt>
                  <dd>{l('Pas obligatoire pour acheter.', 'Not required to buy.')}</dd>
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
          )}
        </div>
      </main>
    </div>
  )
}

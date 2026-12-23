'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSession } from 'next-auth/react'
import Header from '@/components/layout/Header'
import MakerFace from '@/components/ui/MakerFace'
import { useTranslation } from '@/i18n/LanguageContext'
import { GENRES } from '@/types'

interface Producer {
  id: string
  name: string
  displayName?: string | null
  avatar?: string | null
  _count?: { beats: number }
}

// En dessous, la recherche encombre plus qu'elle n'aide.
const SEARCH_FROM = 8

export default function ProducersPage() {
  const { locale } = useTranslation()
  const [producers, setProducers] = useState<Producer[] | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [query, setQuery] = useState('')
  const [shownId, setShownId] = useState('')

  const fr = locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const response = await fetch('/api/producers?limit=100')
      if (!response.ok) throw new Error()
      setProducers((await response.json()).producers ?? [])
    } catch {
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  // Ceux qui ont des beats à écouter passent devant ; sinon l'ordre du site est gardé.
  const makers = (producers ?? [])
    .map((producer) => ({
      ...producer,
      label: producer.displayName || producer.name,
      beats: producer._count?.beats ?? 0,
    }))
    .sort((a, b) => Number(b.beats > 0) - Number(a.beats > 0))
  const visible = makers.filter((maker) =>
    maker.label.toLowerCase().includes(query.trim().toLowerCase())
  )
  const shown = visible.find((maker) => maker.id === shownId) ?? visible[0]

  return (
    <div className="s3 page">
      <Header />
      <main id="main-content" className="w page-end">
        <h1 className="ttl">Beatmakers</h1>
        <p className="lead">
          {l(
            '318 valide chaque beatmaker avant qu’il puisse vendre. Ouvre un profil pour écouter ses prods et le suivre.',
            '318 approves every beatmaker before they can sell. Open a profile to hear their beats and follow them.'
          )}
        </p>

        {makers.length >= SEARCH_FROM && (
          <div className="bar">
            <div className="qf" role="search">
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={l('Un nom de beatmaker', 'A beatmaker name')}
                aria-label={l('Rechercher un beatmaker', 'Search a beatmaker')}
              />
            </div>
          </div>
        )}

        <div style={{ marginTop: makers.length >= SEARCH_FROM ? 0 : 'clamp(28px, 4vw, 56px)' }}>
          {loadError ? (
            <div className="void" role="alert">
              <h4>{l('Impossible de charger les beatmakers', 'Beatmakers could not be loaded')}</h4>
              <button type="button" className="btn f" onClick={() => void load()}>
                {l('Réessayer', 'Try again')}
              </button>
            </div>
          ) : !producers ? (
            <p role="status" className="dim" style={{ minHeight: '40vh' }}>
              {l('Chargement des beatmakers…', 'Loading beatmakers…')}
            </p>
          ) : visible.length === 0 ? (
            <div className="void">
              <h4>
                {query
                  ? l('Aucun beatmaker à ce nom', 'No beatmaker by that name')
                  : l(
                      'Les premiers beatmakers arrivent bientôt',
                      'The first beatmakers are coming soon'
                    )}
              </h4>
            </div>
          ) : (
            <div className="mk">
              <div>
                {visible.map((maker) => (
                  <div
                    key={maker.id}
                    className={`mr${maker.id === shown?.id ? ' on' : ''}`}
                    onPointerEnter={() => setShownId(maker.id)}
                    onFocus={() => setShownId(maker.id)}
                  >
                    <MakerFace name={maker.label} avatar={maker.avatar} sizes="56px" />
                    <Link className="d n" href={`/producer/${maker.id}`}>
                      {maker.label}
                    </Link>
                    {maker.beats > 0 && (
                      <div className="g">
                        {maker.beats} {maker.beats > 1 ? 'beats' : 'beat'}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {shown && (
                <div className="ph">
                  <MakerFace name={shown.label} avatar={shown.avatar} sizes="38vw" />
                </div>
              )}
            </div>
          )}
        </div>

        <section className="sec" id="postuler">
          <div className="sell">
            <Application l={l} />
          </div>
        </section>
      </main>
    </div>
  )
}

type Translate = (french: string, english: string) => string

/** Vendre ses beats : le bloc change selon l'avancement de la candidature. */
function Application({ l }: { l: Translate }) {
  const { data: session, status: sessionStatus } = useSession()
  const [status, setStatus] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [bio, setBio] = useState('')
  const [youtube, setYoutube] = useState('')
  const [portfolio, setPortfolio] = useState('')
  const [genres, setGenres] = useState<string[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const role = (session?.user as { role?: string } | undefined)?.role

  useEffect(() => {
    if (sessionStatus === 'loading') return
    if (sessionStatus !== 'authenticated') {
      setStatus('NOT_LOGGED_IN')
      return
    }
    void fetch('/api/producers/status')
      .then((response) => response.json())
      .then((data) => setStatus(data.status ?? 'NOT_APPLIED'))
      .catch(() => setStatus('NOT_APPLIED'))
  }, [sessionStatus])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (bio.trim().length < 6) {
      return setError(l('Présente-toi en quelques mots.', 'Tell us a few words about you.'))
    }
    if (!genres.length) return setError(l('Choisis au moins un style.', 'Pick at least one style.'))
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/producers/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          producerBio: bio.trim(),
          portfolio: portfolio.trim() || undefined,
          youtube: youtube.trim() || undefined,
          genres,
        }),
      })
      const data = await response.json()
      if (response.ok) {
        setShowForm(false)
        setStatus('PENDING')
      } else {
        setError(data.error || l('Candidature non envoyée.', 'Application not sent.'))
      }
    } catch {
      setError(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  if (showForm) {
    return (
      <form className="frm" onSubmit={submit} noValidate>
        <h2>{l('Ta candidature', 'Your application')}</h2>
        <label className="em">
          {l('Présente-toi : ton style, ton parcours', 'About you: your style, your background')}
          <textarea
            rows={4}
            maxLength={1000}
            value={bio}
            onChange={(event) => setBio(event.target.value)}
          />
        </label>
        <fieldset className="chips">
          <legend>{l('Tes styles', 'Your styles')}</legend>
          {GENRES.map((genre) => (
            <button
              key={genre}
              type="button"
              className="chip"
              aria-pressed={genres.includes(genre)}
              onClick={() =>
                setGenres((list) =>
                  list.includes(genre) ? list.filter((item) => item !== genre) : [...list, genre]
                )
              }
            >
              {genre}
            </button>
          ))}
        </fieldset>
        <label className="em">
          {l('Ta chaîne YouTube (facultatif)', 'Your YouTube channel (optional)')}
          <input
            type="url"
            value={youtube}
            onChange={(event) => setYoutube(event.target.value)}
            placeholder="https://youtube.com/@ta-chaine"
          />
        </label>
        <label className="em">
          {l('Un lien vers tes prods (facultatif)', 'A link to your beats (optional)')}
          <input
            type="url"
            value={portfolio}
            onChange={(event) => setPortfolio(event.target.value)}
            placeholder="https://drive.google.com/…"
          />
        </label>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}
        <div className="alt">
          <button type="submit" className="btn f" disabled={submitting}>
            {submitting
              ? l('Envoi…', 'Sending…')
              : l('Envoyer ma candidature', 'Send my application')}
          </button>
          <button type="button" className="txt" onClick={() => setShowForm(false)}>
            {l('Annuler', 'Cancel')}
          </button>
        </div>
      </form>
    )
  }

  if (status === 'APPROVED' || role === 'ADMIN') {
    return (
      <>
        <h2>{l('Mets un beat en vente', 'Put a beat on sale')}</h2>
        <p className="lead">
          {l('Ton compte beatmaker est validé.', 'Your beatmaker account is approved.')}
        </p>
        <Link className="btn f" href="/producers/upload">
          {l('Uploader un beat', 'Upload a beat')}
        </Link>
      </>
    )
  }
  if (status === 'PENDING') {
    return (
      <>
        <h2>{l('Candidature en cours', 'Application under review')}</h2>
        <p className="lead">
          {l(
            'L’équipe 318 regarde ton profil. Tu recevras un email dès que la décision est prise.',
            'The 318 team is reviewing your profile. You will get an email once it is decided.'
          )}
        </p>
      </>
    )
  }
  if (status === 'SUSPENDED') {
    return (
      <>
        <h2>{l('Ton compte est en pause', 'Your account is on hold')}</h2>
        <p className="lead">
          {l(
            'Vérifie ton compte de paiement dans ton tableau de bord pour remettre tes beats en vente.',
            'Check your payout account in your dashboard to put your beats back on sale.'
          )}
        </p>
        <Link className="btn f" href="/dashboard?tab=settings">
          {l('Ouvrir mes réglages', 'Open my settings')}
        </Link>
      </>
    )
  }
  if (!status) return <div style={{ minHeight: 200 }} />

  const rejected = status === 'REJECTED'
  return (
    <>
      <h2>
        {rejected
          ? l('Candidature non retenue', 'Application not accepted')
          : l('Tu fais des prods ?', 'You make beats?')}
      </h2>
      <p className="lead">
        {rejected
          ? l(
              'Tu peux compléter ton profil et envoyer une nouvelle candidature.',
              'You can improve your profile and send a new application.'
            )
          : l(
              'Mets-les aux enchères ou en achat direct et garde 85 % de chaque vente. L’équipe 318 valide chaque profil.',
              'Auction them or sell them directly and keep 85% of every sale. The 318 team approves every profile.'
            )}
      </p>
      {status === 'NOT_LOGGED_IN' ? (
        <Link className="btn f" href="/register">
          {l('Créer mon compte', 'Create my account')}
        </Link>
      ) : (
        <button type="button" className="btn f" onClick={() => setShowForm(true)}>
          {l('Envoyer ma candidature', 'Apply')}
        </button>
      )}
    </>
  )
}

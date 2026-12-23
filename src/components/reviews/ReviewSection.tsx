'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { cleanBeatTitle } from '@/lib/beat-title'

interface Review {
  id: string
  rating: number
  comment: string | null
  createdAt: string
  author: { name: string; displayName: string | null } | null
  auction: { beat: { title: string } }
}

interface EligibleAuction {
  id: string
  beat: { title: string }
}

interface ReviewSectionProps {
  producerId: string
  producerName: string
  fr: boolean
}

const RATINGS = [1, 2, 3, 4, 5]

/** Avis des acheteurs. Seul un acheteur ayant payé peut en écrire un (vérifié par l'API). */
export default function ReviewSection({ producerId, producerName, fr }: ReviewSectionProps) {
  const { data: session } = useSession()
  const userId = session?.user?.id
  const [reviews, setReviews] = useState<Review[]>([])
  const [average, setAverage] = useState(0)
  const [total, setTotal] = useState(0)
  const [eligible, setEligible] = useState<EligibleAuction[]>([])
  const [showForm, setShowForm] = useState(false)
  const [auctionId, setAuctionId] = useState('')
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const l = (french: string, english: string) => (fr ? french : english)

  useEffect(() => {
    const controller = new AbortController()
    const get = (query: string) =>
      fetch(`/api/reviews?${query}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : null))
        .catch(() => null)

    void get(`producerId=${producerId}`).then((data) => {
      if (!data) return
      setReviews(data.reviews ?? [])
      setAverage(data.avgRating ?? 0)
      setTotal(data.totalReviews ?? 0)
    })
    if (userId) {
      void get(`eligible=${producerId}`).then((data) => {
        const auctions: EligibleAuction[] = data?.eligibleAuctions ?? []
        setEligible(auctions)
        setAuctionId(auctions[0]?.id ?? '')
      })
    }
    return () => controller.abort()
  }, [producerId, userId])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!rating) return setError(l('Choisis une note.', 'Pick a rating.'))
    setSubmitting(true)
    setError('')
    try {
      const response = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ producerId, auctionId, rating, comment: comment.trim() || null }),
      })
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || l('Avis non envoyé.', 'Review not sent.'))
        return
      }
      const left = eligible.filter(({ id }) => id !== auctionId)
      setReviews((list) => [data.review, ...list])
      setAverage(data.newAvgRating)
      setTotal(data.totalReviews)
      setEligible(left)
      setAuctionId(left[0]?.id ?? '')
      setRating(0)
      setComment('')
      setShowForm(false)
      setDone(true)
    } catch {
      setError(l('Erreur de connexion.', 'Connection error.'))
    } finally {
      setSubmitting(false)
    }
  }

  // Une rubrique vide n'apprend rien au visiteur.
  if (reviews.length === 0 && eligible.length === 0) return null

  return (
    <section className="sec w">
      <div className="st">
        <h2>{l('Les avis', 'Reviews')}</h2>
        {total > 0 && (
          <p className="dim">
            {average.toFixed(1).replace('.', fr ? ',' : '.')} / 5, {total}{' '}
            {l('avis d’acheteurs', total > 1 ? 'buyer reviews' : 'buyer review')}
          </p>
        )}
        {eligible.length > 0 && !showForm && (
          <button type="button" className="btn s r" onClick={() => setShowForm(true)}>
            {l('Laisser un avis', 'Leave a review')}
          </button>
        )}
      </div>

      {done && (
        <p role="status" style={{ marginBottom: 18 }}>
          {l('Merci, ton avis est publié.', 'Thanks, your review is live.')}
        </p>
      )}

      {showForm && (
        <form className="frm" onSubmit={submit} style={{ marginBottom: 36 }}>
          {eligible.length > 1 && (
            <label className="em">
              {l('Pour quel achat ?', 'For which purchase?')}
              <select
                className="sel"
                style={{ display: 'block', width: '100%' }}
                value={auctionId}
                onChange={(event) => setAuctionId(event.target.value)}
              >
                {eligible.map(({ id, beat }) => (
                  <option key={id} value={id}>
                    {cleanBeatTitle(beat.title, producerName)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <fieldset className="chips">
            <legend>{l('Ta note', 'Your rating')}</legend>
            {RATINGS.map((value) => (
              <button
                key={value}
                type="button"
                className="chip"
                aria-pressed={rating === value}
                aria-label={`${value} / 5`}
                onClick={() => setRating(value)}
              >
                {value}
              </button>
            ))}
          </fieldset>
          <label className="em">
            {l('Ton commentaire (facultatif)', 'Your comment (optional)')}
            <textarea
              rows={3}
              maxLength={500}
              value={comment}
              onChange={(event) => setComment(event.target.value)}
            />
          </label>
          {error && (
            <p className="err" role="alert">
              {error}
            </p>
          )}
          <div className="alt">
            <button type="submit" className="btn f" disabled={submitting}>
              {submitting ? l('Envoi…', 'Sending…') : l('Publier mon avis', 'Post my review')}
            </button>
            <button type="button" className="txt" onClick={() => setShowForm(false)}>
              {l('Annuler', 'Cancel')}
            </button>
          </div>
        </form>
      )}

      {reviews.map((review) => (
        <article className="rev" key={review.id}>
          <b>
            {review.author?.displayName ||
              review.author?.name ||
              l('Ancien membre', 'Former member')}
          </b>
          <span className="dim">
            , {review.rating} / 5, {cleanBeatTitle(review.auction.beat.title, producerName)},{' '}
            {new Date(review.createdAt).toLocaleDateString(fr ? 'fr-FR' : 'en-GB', {
              month: 'long',
              year: 'numeric',
            })}
          </span>
          {review.comment && <p>{review.comment}</p>}
        </article>
      ))}
    </section>
  )
}

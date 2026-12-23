'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import BeatSleeve from '@/components/ui/BeatSleeve'
import { cleanBeatTitle } from '@/lib/beat-title'

interface SimilarAuction {
  id: string
  currentBid: number
  beat: {
    id: string
    title: string
    coverImage: string | null
    genre: string | null
    bpm: number | null
  }
}

interface SimilarBeatsProps {
  auctionId: string
  fr: boolean
  money: (amount: number) => string
}

export default function SimilarBeats({ auctionId, fr, money }: SimilarBeatsProps) {
  const [beats, setBeats] = useState<SimilarAuction[]>([])

  useEffect(() => {
    const controller = new AbortController()
    void fetch(`/api/auctions/${auctionId}/similar`, { signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => setBeats(data?.beats ?? []))
      .catch(() => {})
    return () => controller.abort()
  }, [auctionId])

  if (beats.length === 0) return null

  return (
    <section className="sec w">
      <div className="st">
        <h2>{fr ? 'Dans le même style' : 'In the same style'}</h2>
      </div>
      <div className="sim">
        {beats.map(({ id, currentBid, beat }) => {
          const title = cleanBeatTitle(beat.title)
          return (
            <Link key={id} href={`/auction/${id}`}>
              <BeatSleeve
                id={beat.id}
                title={title}
                bpm={beat.bpm}
                image={beat.coverImage}
                sizes="(max-width: 680px) 50vw, 220px"
              />
              <b>{title}</b>
              <span className="dim">
                {[beat.genre, beat.bpm && `${beat.bpm} BPM`].filter(Boolean).join(', ')}
              </span>
              <span className="num" style={{ display: 'block' }}>
                {money(currentBid)}
              </span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

'use client'

import { useEffect, useState } from 'react'
import { readPendingBid, type PendingBid } from '@/lib/pending-bid'

/** Rappel affiché pendant l'inscription ou la connexion d'un visiteur qui vient de miser. */
export default function PendingBidNote() {
  const [bid, setBid] = useState<PendingBid | null>(null)
  useEffect(() => setBid(readPendingBid()), [])
  if (!bid) return null

  return (
    <div className="mb-6 rounded-[3px] border border-white/30 p-4 text-sm leading-relaxed text-white">
      <strong className="block text-base">
        Ta mise de {bid.amount.toLocaleString('fr-FR')} € sur « {bid.title} » est prête.
      </strong>
      Elle sera prise en compte une fois ton compte créé. On te ramène ensuite à l’enchère pour la
      valider.
    </div>
  )
}

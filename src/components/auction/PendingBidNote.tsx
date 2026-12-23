'use client'

import { useEffect, useState } from 'react'
import { readPendingBid, type PendingBid } from '@/lib/pending-bid'

/** Rappel affiché pendant l'inscription ou la connexion d'un visiteur qui vient de miser. */
export default function PendingBidNote({ fr }: { fr: boolean }) {
  const [bid, setBid] = useState<PendingBid | null>(null)
  useEffect(() => setBid(readPendingBid()), [])
  if (!bid) return null

  const amount = `${bid.amount.toLocaleString(fr ? 'fr-FR' : 'en-IE')} €`
  return (
    <div className="pend">
      <b className="d num">{amount}</b>
      <p>
        {fr
          ? `Ta mise sur « ${bid.title} » est prête. Connecte-toi ou crée ton compte, on te ramène à l’enchère pour la valider.`
          : `Your bid on “${bid.title}” is ready. Log in or create your account and we take you back to place it.`}
      </p>
    </div>
  )
}

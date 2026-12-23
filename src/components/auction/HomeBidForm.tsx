'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getAuctionPrice } from '@/lib/auction-price'
import { cleanBeatTitle } from '@/lib/beat-title'
import { clearPendingBid, readPendingBid, savePendingBid } from '@/lib/pending-bid'

export interface BidUpdate {
  currentBid: number
  totalBids: number
  endTime?: string
}

export interface BiddableAuction {
  id: string
  currentBid: number
  bidIncrement?: number
  totalBids: number
  licenseType: string
  beat: { title: string }
}

interface HomeBidFormProps {
  auction: BiddableAuction
  ended: boolean
  signedIn: boolean
  detailed?: boolean
  fr: boolean
  money: (amount: number) => string
  onBidPlaced: (auctionId: string, update: BidUpdate) => void
  onRefresh: (auctionId: string) => Promise<BiddableAuction | null>
}

type Message = { text: string; isError: boolean } | null

/** Miser depuis l'accueil. Une mise engage : elle est toujours confirmée par un second clic. */
export default function HomeBidForm({
  auction,
  ended,
  signedIn,
  detailed = false,
  fr,
  money,
  onBidPlaced,
  onRefresh,
}: HomeBidFormProps) {
  const router = useRouter()
  const increment = auction.bidIncrement || 5
  const minimum = auction.currentBid + increment
  const [amount, setAmount] = useState(String(minimum))
  const [confirming, setConfirming] = useState<number | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<Message>(null)
  const submissionRef = useRef(false)
  const say = (frText: string, enText: string, isError = true) =>
    setMessage({ text: fr ? frText : enText, isError })

  // Nouvelle mise d'un autre : on relève le montant s'il est devenu trop bas.
  useEffect(() => {
    if (submissionRef.current) return
    setAmount((value) => (Number(value) >= minimum ? value : String(minimum)))
    setConfirming((value) => (value !== null && value < minimum ? null : value))
  }, [minimum])

  // Retour après l'inscription : la mise confirmée en visiteur est prête à valider.
  useEffect(() => {
    if (!signedIn || ended) return
    const pending = readPendingBid()
    if (pending?.auctionId !== auction.id) return
    clearPendingBid()
    if (pending.amount < minimum) {
      say(
        `Les mises ont monté pendant ton inscription. Nouveau minimum : ${money(minimum)}.`,
        `Bids went up while you signed up. New minimum: ${money(minimum)}.`
      )
      return
    }
    setAmount(String(pending.amount))
    setConfirming(pending.amount)
    say(
      `Ton compte est prêt. Clique pour valider ta mise de ${money(pending.amount)}.`,
      `Your account is ready. Click to place your ${money(pending.amount)} bid.`,
      false
    )
    // Une seule fois, à la connexion.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, ended, auction.id])

  const placed = (value: number, next: number) => {
    setAmount(String(next))
    setConfirming(null)
    say(`Mise de ${money(value)} enregistrée.`, `Your ${money(value)} bid is in.`, false)
  }

  const submit = async (value: number) => {
    if (submissionRef.current) return
    submissionRef.current = true
    setSubmitting(true)
    setMessage(null)
    try {
      const response = await fetch(`/api/auctions/bid?auctionId=${auction.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: value }),
      })
      const data = await response.json().catch(() => null)

      if (response.ok) {
        const currentBid = Number(data?.auction?.currentBid ?? value)
        onBidPlaced(auction.id, {
          currentBid,
          totalBids: Number(data?.auction?.totalBids ?? auction.totalBids + 1),
          endTime: data?.auction?.endTime,
        })
        placed(value, currentBid + increment)
        return
      }

      setConfirming(null)
      if (response.status === 401) {
        say(
          'Ta session a expiré. Reconnecte-toi pour enchérir.',
          'Your session expired. Log in again to bid.'
        )
      } else if (data?.code === 'BID_TOO_LOW' && Number.isFinite(Number(data.minimumBid))) {
        const next = Number(data.minimumBid)
        setAmount(String(next))
        say(
          `Une autre mise vient de passer. Nouveau minimum : ${money(next)}.`,
          `Someone just bid. New minimum: ${money(next)}.`
        )
        await onRefresh(auction.id)
      } else if (data?.code === 'AUCTION_CHANGED') {
        const fresh = await onRefresh(auction.id)
        if (fresh) setAmount(String(fresh.currentBid + (fresh.bidIncrement || increment)))
        say(
          "L'enchère vient de changer. Vérifie le nouveau minimum.",
          'The auction just changed. Check the new minimum.'
        )
      } else {
        say(data?.error || "Impossible de placer l'enchère.", data?.error || 'Bid not placed.')
      }
    } catch {
      // Coupure après l'envoi : on relit l'enchère pour éviter une double mise.
      const fresh = await onRefresh(auction.id)
      setConfirming(null)
      if (fresh?.currentBid === value) {
        placed(value, fresh.currentBid + (fresh.bidIncrement || increment))
      } else {
        say(
          "La réponse n'a pas pu être confirmée. Vérifie le prix avant de réessayer.",
          'We could not confirm the bid. Check the price before trying again.'
        )
      }
    } finally {
      submissionRef.current = false
      setSubmitting(false)
    }
  }

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    if (ended || submitting) return
    const value = Number.parseFloat(amount)
    if (!Number.isFinite(value) || value < minimum) {
      setAmount(String(minimum))
      setConfirming(null)
      return say(`La mise minimum est de ${money(minimum)}.`, `Minimum bid is ${money(minimum)}.`)
    }
    if (confirming !== value) {
      setConfirming(value)
      const due = money(getAuctionPrice(value))
      if (signedIn) {
        return say(
          `Ta mise t'engage : ${due} si tu remportes le beat. Clique encore pour confirmer.`,
          `Your bid is binding: ${due} if you win. Click again to confirm.`,
          false
        )
      }
      return say(
        `Ta mise t'engage : ${due} si tu remportes le beat. Confirme, puis crée ton compte pour la valider.`,
        `Your bid is binding: ${due} if you win. Confirm, then create your account to place it.`,
        false
      )
    }
    if (!signedIn) {
      savePendingBid({
        auctionId: auction.id,
        title: cleanBeatTitle(auction.beat.title),
        amount: value,
      })
      router.push('/register')
      return
    }
    void submit(value)
  }

  const exclusive = auction.licenseType === 'EXCLUSIVE'
  const hint = ended
    ? fr
      ? 'Cette enchère est terminée.'
      : 'This auction has ended.'
    : fr
      ? `Mise minimum ${money(minimum)}.${detailed ? ` Si tu gagnes : ${exclusive ? 'exclusivité, stems et contrat' : 'licence et contrat'}, à régler sous 48 h.` : ''}`
      : `Minimum bid ${money(minimum)}.${detailed ? ` If you win: ${exclusive ? 'exclusive rights, stems and contract' : 'licence and contract'}, payable within 48 h.` : ''}`

  return (
    <div className="bw">
      <form className="bf" onSubmit={onSubmit} noValidate>
        <label>
          <input
            type="number"
            inputMode="decimal"
            min={minimum}
            step="any"
            value={amount}
            disabled={ended}
            aria-label={`${fr ? 'Montant de ta mise' : 'Your bid'}, ${auction.beat.title}`}
            onChange={(event) => {
              setAmount(event.target.value)
              setConfirming(null)
              setMessage(null)
            }}
          />
          <span aria-hidden="true">€</span>
        </label>
        <button className="btn b" disabled={ended || submitting}>
          {submitting
            ? fr
              ? 'Envoi…'
              : 'Sending…'
            : confirming !== null
              ? `${fr ? 'Confirmer' : 'Confirm'} ${money(confirming)}`
              : fr
                ? 'Enchérir'
                : 'Bid'}
        </button>
      </form>
      <div className={`bh${message?.isError ? ' er' : ''}`} role="status">
        {message?.text ?? hint}
      </div>
    </div>
  )
}

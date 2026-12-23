'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import OrderPage, { type Order } from '@/components/checkout/OrderPage'
import PaymentPanel, { usePaymentState } from '@/components/checkout/PaymentPanel'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'
import { loginPath } from '@/lib/login-path'
import { getLicensedAudioFormats, type PublicAudioFormat } from '@/lib/public-license-summary'

interface AuctionInfo {
  id: string
  beat: {
    id: string
    title: string
    bpm: number
    coverImage: string | null
    producer: { name: string; displayName: string | null }
  }
  currentBid: number
  finalPrice: number | null
  licenseType: string
  winningLicense: string | null
  winnerId: string | null
  paidAt: string | null
  paymentDeadline?: string | null
  audioFormats?: PublicAudioFormat[]
}

export default function AuctionCheckoutPage() {
  const auctionId = useParams().id as string
  const router = useRouter()
  const { data: session, status } = useSession()
  const fr = useTranslation().locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  // Présent au retour d'une vérification par la banque.
  const returnedSecret = useSearchParams().get('payment_intent_client_secret')

  const [auction, setAuction] = useState<AuctionInfo | null>(null)
  const [clientSecret, setClientSecret] = useState<string | null>(returnedSecret)
  const [validating, setValidating] = useState(false)
  const [error, setError] = useState('')
  const payment = usePaymentState(clientSecret)

  const load = useCallback(async () => {
    setError('')
    try {
      const response = await fetch(`/api/auctions/${auctionId}`)
      const data = await response.json()
      if (!response.ok) {
        setError(data.error || 'Enchère introuvable')
        return
      }
      setAuction(data)
      if (data.paidAt || returnedSecret) return

      const checkout = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auctionId }),
      })
      const result = await checkout.json()
      if (checkout.ok) setClientSecret(result.clientSecret)
      else if (result.code === 'PAYMENT_IN_PROGRESS') setValidating(true)
      else setError(result.error || 'Paiement indisponible')
    } catch {
      setError(fr ? 'Erreur de connexion, réessaie.' : 'Connection error, try again.')
    }
    // La langue ne doit pas rouvrir un paiement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auctionId, returnedSecret])

  const userId = session?.user?.id
  useEffect(() => {
    if (status === 'unauthenticated') router.push(loginPath())
    else if (userId) void load()
  }, [status, userId, router, load])

  const isMine = Boolean(auction && userId && auction.winnerId === userId)
  const paid = isMine && (Boolean(auction?.paidAt) || payment.state === 'paid')
  const waiting = validating || payment.state === 'processing'

  let order: Order | null = null
  if (auction && isMine) {
    const producer = auction.beat.producer.displayName || auction.beat.producer.name
    const license = auction.winningLicense || auction.licenseType
    order = {
      beatId: auction.beat.id,
      title: cleanBeatTitle(auction.beat.title, producer),
      producer,
      cover: auction.beat.coverImage,
      bpm: auction.beat.bpm,
      license,
      files: getLicensedAudioFormats(auction.audioFormats ?? [], license),
      amount: auction.finalPrice || auction.currentBid,
      deadline: paid || waiting ? null : auction.paymentDeadline,
    }
  }
  const money = (amount: number) =>
    amount.toLocaleString(fr ? 'fr-FR' : 'en-IE', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    })

  if (paid) {
    return (
      <OrderPage title={l('Ce beat est à toi', 'This beat is yours')} order={order} fr={fr}>
        <p className="lead">
          {l(
            'Ton paiement est passé. Tes fichiers et ton contrat sont dans « Mes achats ». Si tu ne les vois pas encore, attends une minute.',
            'Your payment went through. Your files and contract are in “My purchases”. If they are not there yet, give it a minute.'
          )}
        </p>
        <Link className="btn f" style={{ marginTop: 22 }} href="/purchases">
          {l('Voir mes achats', 'See my purchases')}
        </Link>
      </OrderPage>
    )
  }
  if (waiting) {
    return (
      <OrderPage title={l('Paiement en validation', 'Payment under review')} order={order} fr={fr}>
        <p className="lead" role="status">
          {l(
            'Ta banque valide le paiement. Ne paie pas une seconde fois : le beat apparaîtra dans « Mes achats ».',
            'Your bank is confirming the payment. Do not pay again: the beat will show up in “My purchases”.'
          )}
        </p>
        <Link className="btn f" style={{ marginTop: 22 }} href="/purchases">
          {l('Voir mes achats', 'See my purchases')}
        </Link>
      </OrderPage>
    )
  }

  const blocked = error || (auction && !isMine)
  return (
    <OrderPage title={l('Règle ton achat', 'Pay for your beat')} order={order} fr={fr}>
      {blocked ? (
        <div className="void" role="alert">
          <h4>{error || l('Ce paiement n’est pas pour toi', 'This payment is not yours')}</h4>
          {!error && (
            <p>
              {l(
                'Seul le gagnant peut régler cette enchère. Vérifie que tu es connecté avec le bon compte.',
                'Only the winner can pay for this auction. Check that you are logged in with the right account.'
              )}
            </p>
          )}
          <div className="acts">
            {error && (
              <button type="button" className="btn f" onClick={() => void load()}>
                {l('Réessayer', 'Try again')}
              </button>
            )}
            <Link className="btn" href="/my-auctions">
              {l('Mes enchères', 'My auctions')}
            </Link>
          </div>
        </div>
      ) : payment.state === 'unavailable' || payment.state === 'closed' ? (
        <PaymentUnavailable l={l} />
      ) : clientSecret && order && payment.stripe ? (
        <PaymentPanel
          stripe={payment.stripe}
          clientSecret={clientSecret}
          payLabel={`${l('Payer', 'Pay')} ${money(payment.amount ?? order.amount)}`}
          fr={fr}
          onState={payment.setState}
        />
      ) : (
        <p role="status" className="dim">
          {l('Ouverture du paiement sécurisé…', 'Opening secure payment…')}
        </p>
      )}
    </OrderPage>
  )
}

function PaymentUnavailable({ l }: { l: (french: string, english: string) => string }) {
  return (
    <div className="void" role="alert">
      <h4>{l('Le paiement ne s’ouvre pas', 'Payment will not open')}</h4>
      <p>
        {l(
          'Recharge la page. Si ça continue, coupe ton bloqueur de publicités ou change de réseau. Si tu as déjà validé ton paiement, regarde d’abord dans « Mes achats ».',
          'Reload the page. If it persists, turn off your ad blocker or change network. If you already approved the payment, check “My purchases” first.'
        )}
      </p>
      <button
        type="button"
        className="btn f"
        onClick={() => window.location.replace(window.location.pathname)}
      >
        {l('Recharger', 'Reload')}
      </button>
    </div>
  )
}

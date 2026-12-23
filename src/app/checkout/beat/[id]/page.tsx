'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { useSession } from 'next-auth/react'
import OrderPage from '@/components/checkout/OrderPage'
import PaymentPanel, { usePaymentState } from '@/components/checkout/PaymentPanel'
import { useTranslation } from '@/i18n/LanguageContext'
import { cleanBeatTitle } from '@/lib/beat-title'

export default function BeatCheckoutPage() {
  const beatId = useParams().id as string
  const params = useSearchParams()
  const { status } = useSession()
  const fr = useTranslation().locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const [clientSecret, setClientSecret] = useState<string | null>(null)
  const [looked, setLooked] = useState(false)
  const payment = usePaymentState(clientSecret)

  // Au retour de la banque le secret est dans l'adresse, sinon la fiche du beat l'a rangé ici.
  useEffect(() => {
    let secret = params.get('payment_intent_client_secret')
    try {
      secret ??= sessionStorage.getItem(`checkout_cs_${beatId}`)
    } catch {}
    setClientSecret(secret)
    setLooked(true)
  }, [beatId, params])

  const license = params.get('license') || 'BASIC'
  // Le montant vient de Stripe, jamais de l'adresse de la page.
  const order =
    payment.amount !== null
      ? {
          beatId,
          title: cleanBeatTitle(params.get('title') || 'Beat'),
          license,
          amount: payment.amount,
        }
      : null
  const signedIn = status === 'authenticated'

  if (payment.state === 'paid' || payment.state === 'processing') {
    const paid = payment.state === 'paid'
    return (
      <OrderPage
        title={
          paid
            ? l('Ce beat est à toi', 'This beat is yours')
            : l('Paiement en validation', 'Payment under review')
        }
        order={order}
        fr={fr}
      >
        <p className="lead" role="status">
          {paid
            ? l(
                'Ton paiement est passé. Tes fichiers et ton contrat arrivent par email. Pense à regarder dans les spams.',
                'Your payment went through. Your files and contract are on their way by email. Check your spam folder too.'
              )
            : l(
                'Ta banque valide le paiement. Ne paie pas une seconde fois : tu recevras un email dès que c’est bon.',
                'Your bank is confirming the payment. Do not pay again: you will get an email once it is done.'
              )}
        </p>
        <div className="alt" style={{ marginTop: 22 }}>
          {signedIn && (
            <Link className="btn f" href="/purchases">
              {l('Voir mes achats', 'See my purchases')}
            </Link>
          )}
          <Link className={`btn${signedIn ? '' : ' f'}`} href="/nouveautes">
            {l('Écouter d’autres beats', 'Hear more beats')}
          </Link>
        </div>
      </OrderPage>
    )
  }

  const broken =
    (looked && !clientSecret) || payment.state === 'unavailable' || payment.state === 'closed'
  return (
    <OrderPage title={l('Règle ton achat', 'Pay for your beat')} order={order} fr={fr}>
      {broken ? (
        <div className="void" role="alert">
          <h4>{l('Le paiement ne s’ouvre pas', 'Payment will not open')}</h4>
          <p>
            {l(
              'Reviens sur la fiche du beat et relance l’achat. Si tu as déjà validé ton paiement, attends plutôt l’email de confirmation.',
              'Go back to the beat page and start again. If you already approved the payment, wait for the confirmation email instead.'
            )}
          </p>
          <Link className="btn f" href={`/beat/${beatId}`}>
            {l('Revenir au beat', 'Back to the beat')}
          </Link>
        </div>
      ) : clientSecret && payment.stripe && order ? (
        <PaymentPanel
          stripe={payment.stripe}
          clientSecret={clientSecret}
          payLabel={`${l('Payer', 'Pay')} ${order.amount.toLocaleString(fr ? 'fr-FR' : 'en-IE', {
            style: 'currency',
            currency: 'EUR',
            minimumFractionDigits: Number.isInteger(order.amount) ? 0 : 2,
          })}`}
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

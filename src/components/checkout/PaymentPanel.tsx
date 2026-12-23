'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe, type Stripe } from '@stripe/stripe-js'
import { useTheme } from '@/contexts/ThemeContext'
import { toPaymentState, type PaymentState } from '@/lib/payment-state'

export type OrderState = PaymentState | 'loading' | 'unavailable'

let stripeLoader: Promise<Stripe | null> | null = null
/** Chargé seulement ici. Un échec (réseau, bloqueur) n'est pas gardé : on peut réessayer. */
function getStripe(): Promise<Stripe | null> {
  stripeLoader ??= loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!).catch(() => {
    stripeLoader = null
    return null
  })
  return stripeLoader
}

/**
 * Lit l'état réel du paiement chez Stripe. Indispensable au retour de la banque :
 * sinon la page redemanderait une carte à quelqu'un qui vient de payer.
 */
export function usePaymentState(clientSecret: string | null) {
  const [stripe, setStripe] = useState<Stripe | null>(null)
  const [state, setState] = useState<OrderState>('loading')
  const [amount, setAmount] = useState<number | null>(null)

  const refresh = useCallback(async () => {
    if (!clientSecret) return
    const loaded = await getStripe()
    if (!loaded) return setState('unavailable')
    try {
      const { paymentIntent } = await loaded.retrievePaymentIntent(clientSecret)
      if (!paymentIntent) return setState('unavailable')
      setStripe(loaded)
      setAmount(paymentIntent.amount / 100)
      setState(toPaymentState(paymentIntent.status))
    } catch {
      setState('unavailable')
    }
  }, [clientSecret])

  useEffect(() => {
    void refresh()
  }, [refresh])

  // Certains moyens de paiement mettent quelques secondes à répondre.
  useEffect(() => {
    if (state !== 'processing') return
    const timer = setInterval(() => void refresh(), 4000)
    return () => clearInterval(timer)
  }, [state, refresh])

  return { stripe, state, amount, refresh, setState }
}

interface PaymentPanelProps {
  stripe: Stripe
  clientSecret: string
  payLabel: string
  fr: boolean
  onState: (state: PaymentState) => void
}

export default function PaymentPanel({
  stripe,
  clientSecret,
  payLabel,
  fr,
  onState,
}: PaymentPanelProps) {
  const light = useTheme().theme === 'light'
  return (
    <Elements
      key={light ? 'light' : 'dark'}
      stripe={stripe}
      options={{
        clientSecret,
        locale: fr ? 'fr' : 'en',
        appearance: {
          theme: light ? 'stripe' : 'night',
          variables: {
            colorPrimary: light ? '#141413' : '#f3f1ec',
            colorBackground: light ? '#ffffff' : '#0c0c0d',
            colorText: light ? '#141413' : '#f3f1ec',
            colorTextSecondary: light ? '#5a5751' : '#aaa7a0',
            colorDanger: light ? '#bd2218' : '#ff5a4d',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            fontSizeBase: '16px',
            borderRadius: '3px',
          },
          rules: {
            '.Input, .Tab, .Block': {
              border: `1px solid ${light ? 'rgba(0,0,0,0.42)' : 'rgba(255,255,255,0.34)'}`,
              boxShadow: 'none',
            },
          },
        },
      }}
    >
      <PaymentForm payLabel={payLabel} fr={fr} onState={onState} />
    </Elements>
  )
}

function PaymentForm({
  payLabel,
  fr,
  onState,
}: Pick<PaymentPanelProps, 'payLabel' | 'fr' | 'onState'>) {
  const stripe = useStripe()
  const elements = useElements()
  const [ready, setReady] = useState(false)
  const [paying, setPaying] = useState(false)
  const [error, setError] = useState('')
  const l = (french: string, english: string) => (fr ? french : english)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!stripe || !elements || paying) return
    setPaying(true)
    setError('')
    try {
      const result = await stripe.confirmPayment({
        elements,
        confirmParams: { return_url: window.location.href },
        redirect: 'if_required',
      })
      if (!result.error) return onState(toPaymentState(result.paymentIntent.status))
      // Déjà passé dans un autre onglet : pas une erreur pour l'acheteur.
      const known = result.error.payment_intent?.status
      if (known === 'succeeded' || known === 'processing') return onState(toPaymentState(known))
      setError(
        result.error.message || l('Le paiement n’est pas passé.', 'The payment did not go through.')
      )
    } catch {
      setError(
        l(
          'La réponse n’est pas arrivée. Recharge la page avant de réessayer, pour ne pas payer deux fois.',
          'We got no answer. Reload the page before trying again so you do not pay twice.'
        )
      )
    }
    setPaying(false)
  }

  return (
    <form onSubmit={submit}>
      <PaymentElement
        onReady={() => setReady(true)}
        onLoadError={() =>
          setError(
            l(
              'Le formulaire de carte ne s’affiche pas. Recharge la page.',
              'The card form did not load. Reload the page.'
            )
          )
        }
        options={{
          layout: 'tabs',
          defaultValues: { billingDetails: { address: { country: 'FR' } } },
        }}
      />
      {error && (
        <p role="alert" className="err">
          {error}
        </p>
      )}
      <button type="submit" className="btn f big" disabled={!stripe || !ready || paying}>
        {paying ? l('Paiement en cours…', 'Paying…') : payLabel}
      </button>
      <p className="note">
        {l('En payant, tu acceptes les ', 'By paying, you accept the ')}
        <Link className="txt" href="/cgv" target="_blank">
          {l('conditions de vente', 'terms of sale')}
        </Link>
        {l(
          '. Les fichiers sont livrés tout de suite : tu renonces à ton droit de rétractation.',
          '. Files are delivered right away: you waive your right of withdrawal.'
        )}
      </p>
    </form>
  )
}

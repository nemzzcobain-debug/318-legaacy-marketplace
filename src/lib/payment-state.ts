/** États Stripe utiles à l'écran de paiement. */
export type PaymentState = 'ready' | 'paid' | 'processing' | 'closed'

export function toPaymentState(status: string | undefined): PaymentState {
  if (status === 'succeeded') return 'paid'
  if (status === 'processing' || status === 'requires_capture') return 'processing'
  if (status === 'canceled') return 'closed'
  return 'ready'
}

/**
 * Un paiement déjà ouvert pour le même montant est repris au lieu d'en créer un autre :
 * sinon un retour de la banque ou un second onglet permettrait de payer deux fois.
 */
export function canReusePayment(
  payment: { status: string; amount: number; client_secret: string | null },
  amountInCents: number
): boolean {
  return (
    toPaymentState(payment.status) === 'ready' &&
    payment.amount === amountInCents &&
    Boolean(payment.client_secret)
  )
}

import { describe, expect, it } from 'vitest'
import { canReusePayment, toPaymentState } from '@/lib/payment-state'

describe('toPaymentState', () => {
  it.each([
    ['succeeded', 'paid'],
    ['processing', 'processing'],
    ['requires_payment_method', 'ready'],
    ['requires_action', 'ready'],
    ['canceled', 'closed'],
  ])('%s devient %s', (status, state) => expect(toPaymentState(status)).toBe(state))
})

describe('canReusePayment', () => {
  const payment = { status: 'requires_payment_method', amount: 19000, client_secret: 'cs' }
  it('reprend le paiement ouvert pour le même montant', () => {
    expect(canReusePayment(payment, 19000)).toBe(true)
  })
  it('refuse un autre montant ou un paiement terminé', () => {
    expect(canReusePayment(payment, 5000)).toBe(false)
    expect(canReusePayment({ ...payment, status: 'succeeded' }, 19000)).toBe(false)
  })
})

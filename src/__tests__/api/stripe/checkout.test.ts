import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const { prismaMock, retrieveMock, heldMock, sessionMock } = vi.hoisted(() => ({
  prismaMock: { auction: { findUnique: vi.fn(), update: vi.fn() } },
  retrieveMock: vi.fn(),
  heldMock: vi.fn(),
  sessionMock: vi.fn(),
}))

vi.mock('next-auth', () => ({ getServerSession: sessionMock }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))
vi.mock('@/lib/prisma', () => ({ prisma: prismaMock }))
vi.mock('@/lib/stripe', () => ({
  stripe: { paymentIntents: { retrieve: retrieveMock } },
  createAuctionPaymentIntent: vi.fn(),
  createHeldPaymentIntent: heldMock,
  isConnectAccountReady: vi.fn(),
}))

import { POST } from '@/app/api/stripe/checkout/route'

const pay = () =>
  POST(
    new NextRequest('http://localhost/api/stripe/checkout', {
      method: 'POST',
      body: JSON.stringify({ auctionId: 'a1' }),
    })
  )

describe('POST /api/stripe/checkout', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    sessionMock.mockResolvedValue({ user: { id: 'u1', email: 'a@b.c' } })
    prismaMock.auction.findUnique.mockResolvedValue({
      id: 'a1',
      status: 'ENDED',
      endTime: new Date(0),
      winnerId: 'u1',
      paidAt: null,
      finalPrice: 190,
      currentBid: 190,
      licenseType: 'EXCLUSIVE',
      winningLicense: 'EXCLUSIVE',
      stripePaymentId: 'pi_1',
      beat: { title: 'Therapy', producer: { id: 'p1', stripeAccountId: null } },
    })
    heldMock.mockResolvedValue({
      paymentIntent: { id: 'pi_2' },
      clientSecret: 'cs_2',
      commission: 28.5,
      producerPayout: 161.5,
    })
  })

  it.each(['succeeded', 'processing'])('ne rouvre pas un paiement %s', async (status) => {
    retrieveMock.mockResolvedValue({ id: 'pi_1', status, amount: 19000, client_secret: 'cs_1' })
    const response = await pay()
    expect(response.status).toBe(409)
    expect((await response.json()).code).toBe('PAYMENT_IN_PROGRESS')
    expect(heldMock).not.toHaveBeenCalled()
  })

  it('reprend le paiement déjà ouvert', async () => {
    retrieveMock.mockResolvedValue({
      id: 'pi_1',
      status: 'requires_payment_method',
      amount: 19000,
      client_secret: 'cs_1',
    })
    expect((await (await pay()).json()).clientSecret).toBe('cs_1')
    expect(heldMock).not.toHaveBeenCalled()
  })

  it('en crée un nouveau si l’ancien n’est plus utilisable', async () => {
    retrieveMock.mockResolvedValue({ id: 'pi_1', status: 'canceled', amount: 19000 })
    expect((await (await pay()).json()).clientSecret).toBe('cs_2')
  })

  it('n’ouvre rien si Stripe ne répond pas', async () => {
    retrieveMock.mockRejectedValue(new Error('réseau'))
    expect((await pay()).status).toBe(500)
    expect(heldMock).not.toHaveBeenCalled()
  })
})

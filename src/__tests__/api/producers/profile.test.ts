import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  findUnique: vi.fn(),
  auctionCount: vi.fn(),
  auctionAggregate: vi.fn(),
  followCount: vi.fn(),
}))

vi.mock('next-auth', () => ({
  getServerSession: mocks.getServerSession,
}))

vi.mock('@/lib/auth', () => ({
  authOptions: {},
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: { findUnique: mocks.findUnique },
    auction: {
      count: mocks.auctionCount,
      aggregate: mocks.auctionAggregate,
    },
    follow: { count: mocks.followCount },
  },
}))

import { GET } from '@/app/api/producers/[id]/route'

const pendingProducer = {
  id: 'producer-pending',
  name: 'Beatmaker Test',
  displayName: null,
  avatar: null,
  bio: null,
  producerBio: 'Ma candidature',
  producerStatus: 'PENDING',
  role: 'PRODUCER',
  rating: 0,
  totalSales: 0,
  createdAt: new Date('2026-08-01T10:00:00.000Z'),
  beats: [],
}

describe('profil producteur', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.findUnique.mockResolvedValue(pendingProducer)
    mocks.auctionCount.mockResolvedValue(0)
    mocks.auctionAggregate.mockResolvedValue({ _sum: { producerPayout: 0 } })
    mocks.followCount.mockResolvedValue(0)
  })

  it('reste invisible pour un visiteur public', async () => {
    mocks.getServerSession.mockResolvedValue(null)

    const response = await GET(
      new Request('https://www.318marketplace.com/api/producers/producer-pending'),
      { params: Promise.resolve({ id: 'producer-pending' }) }
    )

    expect(response.status).toBe(404)
    await expect(response.json()).resolves.toEqual({ error: 'Producteur non trouve' })
  })

  it('est visible par l’administrateur avec les beats de candidature', async () => {
    mocks.getServerSession.mockResolvedValue({
      user: { id: 'admin-id', role: 'ADMIN' },
    })

    const response = await GET(
      new Request('https://www.318marketplace.com/api/producers/producer-pending'),
      { params: Promise.resolve({ id: 'producer-pending' }) }
    )

    expect(response.status).toBe(200)
    expect(mocks.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'producer-pending' },
        select: expect.objectContaining({
          beats: expect.objectContaining({
            where: {
              status: { in: ['ACTIVE', 'DRAFT', 'PENDING', 'REJECTED'] },
            },
          }),
        }),
      })
    )
  })

  it('ne compte que les beats affichés sans exposer de chiffres de vente au public', async () => {
    mocks.getServerSession.mockResolvedValue(null)
    mocks.findUnique.mockResolvedValue({
      ...pendingProducer,
      producerStatus: 'APPROVED',
      beats: [
        { id: 'public-1', plays: 9, _count: { likes: 3 }, auctions: [{ id: 'live-auction' }] },
        { id: 'public-2', plays: 4, _count: { likes: 1 }, auctions: [] },
      ],
    })

    const response = await GET(
      new Request('https://www.318marketplace.com/api/producers/producer-pending'),
      { params: Promise.resolve({ id: 'producer-pending' }) }
    )

    expect(response.status).toBe(200)
    expect(mocks.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          beats: expect.objectContaining({
            where: { status: 'ACTIVE', producer: { producerStatus: 'APPROVED' } },
            select: expect.objectContaining({
              auctions: expect.objectContaining({
                where: {
                  AND: [
                    { beat: { status: 'ACTIVE', producer: { producerStatus: 'APPROVED' } } },
                    {
                      status: { in: ['ACTIVE', 'ENDING_SOON'] },
                      startTime: { lte: expect.any(Date) },
                      endTime: { gt: expect.any(Date) },
                    },
                  ],
                },
              }),
            }),
          }),
        }),
      })
    )
    expect(mocks.auctionCount).not.toHaveBeenCalled()
    expect(mocks.auctionAggregate).not.toHaveBeenCalled()

    const data = await response.json()
    expect(data.stats).toEqual({
      totalBeats: 2,
      totalAuctions: 1,
      totalPlays: 13,
      totalLikes: 4,
      totalFollowers: 0,
      memberSince: '2026-08-01T10:00:00.000Z',
    })
    expect(data).not.toHaveProperty('_count')
  })

  it('garde le nombre de ventes et les revenus accessibles au producteur lui-même', async () => {
    mocks.getServerSession.mockResolvedValue({ user: { id: pendingProducer.id, role: 'PRODUCER' } })
    mocks.auctionCount.mockResolvedValue(2)
    mocks.auctionAggregate.mockResolvedValue({ _sum: { producerPayout: 84 } })

    const response = await GET(
      new Request('https://www.318marketplace.com/api/producers/producer-pending'),
      { params: Promise.resolve({ id: pendingProducer.id }) }
    )

    const data = await response.json()
    expect(response.status).toBe(200)
    expect(data.stats).toMatchObject({ completedAuctions: 2, totalRevenue: 84 })
  })
})

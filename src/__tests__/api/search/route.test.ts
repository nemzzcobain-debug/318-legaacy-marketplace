import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findMany: vi.fn(),
  count: vi.fn(),
  groupBy: vi.fn(),
}))

vi.mock('@/lib/prisma', () => ({
  prisma: {
    auction: { findMany: mocks.findMany, count: mocks.count },
    beat: { groupBy: mocks.groupBy },
  },
}))

import { GET } from '@/app/api/search/route'
import { PUBLIC_BEAT_WHERE } from '@/lib/public-catalog'

const visibleLive = {
  AND: [
    { beat: PUBLIC_BEAT_WHERE },
    {
      status: { in: ['ACTIVE', 'ENDING_SOON'] },
      startTime: { lte: expect.any(Date) },
      endTime: { gt: expect.any(Date) },
    },
  ],
}

describe('public auction search', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mocks.findMany.mockResolvedValue([])
    mocks.count.mockResolvedValue(0)
    mocks.groupBy.mockResolvedValue([])
  })

  it('combines style, text and BPM without overwriting public visibility or each other', async () => {
    const response = await GET(
      new NextRequest(
        'https://www.318marketplace.com/api/search?q=night&genre=Trap&bpmMin=120&bpmMax=140&priceMax=150&licenseType=EXCLUSIVE'
      )
    )

    expect(response.status).toBe(200)
    const where = {
      AND: [
        visibleLive,
        {
          beat: {
            genre: { equals: 'Trap', mode: 'insensitive' },
            OR: expect.arrayContaining([{ title: { contains: 'night', mode: 'insensitive' } }]),
          },
        },
        { beat: { bpm: { gte: 120, lte: 140 } } },
        { currentBid: { lte: 150 } },
        { licenseType: 'EXCLUSIVE' },
      ],
    }
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ where }))
    expect(mocks.count).toHaveBeenCalledWith({ where })
  })

  it('selects only the public fields needed by search cards', async () => {
    await GET(new NextRequest('https://www.318marketplace.com/api/search'))

    const { select } = mocks.findMany.mock.calls[0][0]
    expect(select).toHaveProperty('beat.select.audioUrl', true)
    expect(select).not.toHaveProperty('beat.select.audioOriginal')
    expect(select).not.toHaveProperty('beat.select.stemsFiles')
    expect(select).not.toHaveProperty('beat.select.aiAdminNote')
    expect(select).not.toHaveProperty('stripePaymentId')
  })

  it('only serves facet values from public beats with a live auction in the current view', async () => {
    const response = await GET(new NextRequest('https://www.318marketplace.com/api/search'))

    expect(response.status).toBe(200)
    const facetWhere = {
      AND: [PUBLIC_BEAT_WHERE, { auctions: { some: visibleLive } }],
    }
    expect(mocks.groupBy).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ by: ['genre'], where: facetWhere })
    )
    expect(mocks.groupBy).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ by: ['key'], where: { AND: [facetWhere, { key: { not: null } }] } })
    )
    expect(mocks.groupBy).toHaveBeenNthCalledWith(
      3,
      expect.objectContaining({
        by: ['mood'],
        where: { AND: [facetWhere, { mood: { not: null } }] },
      })
    )

    await expect(response.json()).resolves.toMatchObject({
      auctions: [],
      pagination: { total: 0 },
      filters: { genres: [], keys: [], moods: [] },
    })
  })
})

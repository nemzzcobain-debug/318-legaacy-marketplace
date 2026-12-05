import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest } from 'next/server'

const mocks = vi.hoisted(() => ({ findFirst: vi.fn(), getServerSession: vi.fn() }))

vi.mock('@/lib/prisma', () => ({ prisma: { auction: { findFirst: mocks.findFirst } } }))
vi.mock('next-auth', () => ({ getServerSession: mocks.getServerSession }))
vi.mock('@/lib/auth', () => ({ authOptions: {} }))

import { GET } from '@/app/api/auctions/[id]/route'

function getAuction() {
  return GET(new NextRequest('http://localhost/api/auctions/lot-001'), {
    params: Promise.resolve({ id: 'lot-001' }),
  })
}

describe('configuration publique du lot', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getServerSession.mockResolvedValue(null)
  })

  it('annonce les formats et conserve la licence fixe sans exposer les liens payants', async () => {
    mocks.findFirst.mockResolvedValue({
      id: 'lot-001',
      licenseType: 'PREMIUM',
      beat: {
        audioUrl: 'https://storage.example/preview.mp3',
        audioOriginal: 'private-original.mp3',
        audioWav: 'private-original.wav',
        stemsUrl: null,
        stemsFiles: '[{"url":"private-stem.wav"}]',
      },
    })
    const response = await getAuction()
    const result = await response.json()

    expect(response.status).toBe(200)
    expect(result.licenseType).toBe('PREMIUM')
    expect(result.audioFormats).toEqual(['MP3', 'WAV', 'Stems'])
    expect(result.beat).toEqual({ audioUrl: 'https://storage.example/preview.mp3' })
    expect(JSON.stringify(result)).not.toContain('private-')
  })

  it('ne publie pas de formats pour un lot hors catalogue', async () => {
    mocks.findFirst.mockResolvedValue(null)
    const response = await getAuction()
    expect(response.status).toBe(404)
    expect(await response.json()).not.toHaveProperty('audioFormats')
  })
})

export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { PUBLIC_BEAT_WHERE } from '@/lib/public-catalog'

// GET /api/producers - Liste des producteurs approuvés
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'))
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')))

    const [producers, total] = await Promise.all([
      prisma.user.findMany({
        where: {
          role: 'PRODUCER',
          producerStatus: 'APPROVED',
        },
        select: {
          id: true,
          name: true,
          displayName: true,
          avatar: true,
          bio: true,
          producerBio: true,
          rating: true,
          createdAt: true,
          _count: {
            select: {
              beats: { where: PUBLIC_BEAT_WHERE },
            },
          },
        },
        orderBy: { totalSales: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.user.count({
        where: {
          role: 'PRODUCER',
          producerStatus: 'APPROVED',
        },
      }),
    ])

    return NextResponse.json({
      producers,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (error) {
    console.error('Erreur listing producteurs:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

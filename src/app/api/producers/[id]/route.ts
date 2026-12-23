export const dynamic = 'force-dynamic'

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getDirectOffers, getLowestOfferPrice } from '@/lib/direct-offers'
import { getPublicLiveAuctionWhere, PUBLIC_BEAT_WHERE } from '@/lib/public-catalog'

// GET — Récupérer le profil public d'un producteur
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    const canPreviewPrivateProfile = session?.user?.role === 'ADMIN' || session?.user?.id === id
    const visibleBeatWhere = canPreviewPrivateProfile
      ? { status: { in: ['ACTIVE', 'DRAFT', 'PENDING', 'REJECTED'] } }
      : PUBLIC_BEAT_WHERE
    const liveAuctionsWhere = getPublicLiveAuctionWhere()
    const producer = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        displayName: true,
        avatar: true,
        bio: true,
        producerBio: true,
        producerStatus: true,
        role: true,
        rating: true,
        createdAt: true,
        beats: {
          where: visibleBeatWhere,
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            title: true,
            genre: true,
            mood: true,
            bpm: true,
            key: true,
            audioUrl: true,
            coverImage: true,
            plays: true,
            status: true,
            createdAt: true,
            // Pour calculer le prix affiché, jamais renvoyés.
            saleMode: true,
            priceMp3: true,
            priceWav: true,
            priceStems: true,
            audioOriginal: true,
            audioWav: true,
            stemsUrl: true,
            stemsFiles: true,
            _count: { select: { likes: true } },
            auctions: {
              where: liveAuctionsWhere,
              select: {
                id: true,
                status: true,
                currentBid: true,
                startPrice: true,
                totalBids: true,
                endTime: true,
                licenseType: true,
              },
              take: 1,
              orderBy: { createdAt: 'desc' },
            },
          },
        },
      },
    })

    if (!producer) {
      return NextResponse.json({ error: 'Producteur non trouve' }, { status: 404 })
    }

    if (producer.role !== 'PRODUCER' && producer.role !== 'ADMIN') {
      return NextResponse.json(
        { error: "Cet utilisateur n'est pas un producteur" },
        { status: 404 }
      )
    }

    if (producer.producerStatus !== 'APPROVED' && !canPreviewPrivateProfile) {
      return NextResponse.json({ error: 'Producteur non trouve' }, { status: 404 })
    }

    // Derive catalogue metrics from the same rows the visitor can actually see.
    const { totalPlays, totalLikes } = producer.beats.reduce(
      (totals, beat) => ({
        totalPlays: totals.totalPlays + beat.plays,
        totalLikes: totals.totalLikes + beat._count.likes,
      }),
      { totalPlays: 0, totalLikes: 0 }
    )
    const totalAuctions = producer.beats.filter((beat) => beat.auctions.length > 0).length

    let totalFollowers = 0
    try {
      totalFollowers = await prisma.follow.count({ where: { followingId: id } })
    } catch {}

    // Keep sale figures private: owner/administrator only. Revenue is owner-only.
    const privateStats: { completedAuctions?: number; totalRevenue?: number } = {}
    if (canPreviewPrivateProfile) {
      privateStats.completedAuctions = await prisma.auction.count({
        where: { beat: { producerId: id }, status: 'COMPLETED' },
      })
    }

    if (session?.user?.id === id) {
      const revenue = await prisma.auction.aggregate({
        where: { beat: { producerId: id }, status: 'COMPLETED' },
        _sum: { producerPayout: true },
      })
      privateStats.totalRevenue = revenue._sum.producerPayout || 0
    }

    const stats = {
      totalBeats: producer.beats.length,
      totalAuctions,
      totalPlays,
      totalLikes,
      totalFollowers,
      memberSince: producer.createdAt,
      ...privateStats,
    }

    return NextResponse.json({
      ...producer,
      beats: producer.beats.map((beat) => ({
        id: beat.id,
        title: beat.title,
        genre: beat.genre,
        mood: beat.mood,
        bpm: beat.bpm,
        key: beat.key,
        audioUrl: beat.audioUrl,
        coverImage: beat.coverImage,
        status: beat.status,
        createdAt: beat.createdAt,
        auctions: beat.auctions,
        price: getLowestOfferPrice(getDirectOffers(beat, null)),
      })),
      stats,
    })
  } catch (error) {
    console.error('Erreur profil producteur:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

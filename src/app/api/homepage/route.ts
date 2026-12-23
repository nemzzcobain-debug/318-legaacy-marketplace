export const dynamic = 'force-dynamic'

// ─── 318 LEGAACY Marketplace - Homepage API ───
// Returns: platform stats, featured producers, top genres

import { NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { parseSupabaseUrl, getStreamUrl } from '@/lib/supabase'
import { getDirectOffers, getLowestOfferPrice } from '@/lib/direct-offers'
import {
  getPublicFeaturedBeatWhere,
  getPublicLiveAuctionWhere,
  PUBLIC_BEAT_WHERE,
} from '@/lib/public-catalog'

async function getNouveautesPreview() {
  try {
    const playlist = await prisma.playlist.findFirst({
      where: { name: 'Nouveautés', visibility: 'PUBLIC' },
      select: { id: true },
    })
    if (!playlist) return []

    const playlistBeats = await prisma.playlistBeat.findMany({
      where: {
        playlistId: playlist.id,
        beat: {
          AND: [
            PUBLIC_BEAT_WHERE,
            { auctions: { none: { status: { in: ['ACTIVE', 'ENDING_SOON', 'SCHEDULED'] } } } },
          ],
        },
      },
      orderBy: { addedAt: 'desc' },
      take: 12,
      include: {
        beat: {
          include: {
            producer: { select: { id: true, name: true, displayName: true, avatar: true } },
            auctions: {
              where: { status: { in: ['ENDED', 'COMPLETED', 'CANCELLED'] } },
              orderBy: { endTime: 'desc' },
              take: 1,
              select: { startPrice: true, buyNowPrice: true },
            },
          },
        },
      },
    })

    const results = playlistBeats.map((pb) => {
      let streamUrl = pb.beat.audioUrl
      if (streamUrl) {
        const parsed = parseSupabaseUrl(streamUrl)
        if (parsed) {
          streamUrl = getStreamUrl(parsed.bucket, parsed.path)
        }
      }
      const lastAuction = pb.beat.auctions[0]
      return {
        id: pb.beat.id,
        title: pb.beat.title,
        genre: (pb.beat as any).genre || 'Trap',
        bpm: (pb.beat as any).bpm || 140,
        coverImage: (pb.beat as any).coverImage || null,
        audioUrl: streamUrl,
        key: pb.beat.key,
        producer: pb.beat.producer.displayName || pb.beat.producer.name,
        // Prix affiché = prix facturé par l'API d'achat.
        price: getLowestOfferPrice(getDirectOffers(pb.beat, lastAuction?.startPrice || 20)),
      }
    })
    return results.filter(({ price }) => price !== null)
  } catch {
    return []
  }
}

export async function GET() {
  try {
    const now = new Date()

    // Run all queries in parallel
    const [
      totalBeats,
      totalAuctions,
      totalProducers,
      totalBids,
      totalCompleted,
      totalRevenue,
      featuredProducers,
      topGenres,
      featuredBeats,
    ] = await Promise.all([
      // Total beats
      prisma.beat.count({ where: PUBLIC_BEAT_WHERE }),

      // Total active auctions
      prisma.auction.count({
        where: getPublicLiveAuctionWhere(now),
      }),

      // Total verified producers
      prisma.user.count({
        where: { role: 'PRODUCER', producerStatus: 'APPROVED' },
      }),

      // Total bids ever placed
      prisma.bid.count(),

      // Total completed sales
      prisma.auction.count({
        where: { status: 'COMPLETED' },
      }),

      // Total revenue
      prisma.auction.aggregate({
        where: { status: 'COMPLETED' },
        _sum: { finalPrice: true },
      }),

      // Featured producers: top by completed sales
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
          producerBio: true,
          _count: {
            select: {
              beats: { where: PUBLIC_BEAT_WHERE },
            },
          },
        },
        orderBy: { totalSales: 'desc' },
        take: 6,
      }),

      // Top genres from active beats
      prisma.beat.groupBy({
        by: ['genre'],
        where: PUBLIC_BEAT_WHERE,
        _count: true,
        orderBy: { _count: { genre: 'desc' } },
        take: 8,
      }),

      // Featured beats (admin-selected)
      prisma.beat.findMany({
        where: getPublicFeaturedBeatWhere(),
        orderBy: { featuredOrder: 'asc' },
        select: {
          id: true,
          title: true,
          genre: true,
          bpm: true,
          key: true,
          coverImage: true,
          audioUrl: true,
          priceMp3: true,
          priceWav: true,
          priceStems: true,
          // Pour savoir quelles licences sont livrables, jamais renvoyés.
          saleMode: true,
          audioOriginal: true,
          audioWav: true,
          stemsUrl: true,
          stemsFiles: true,
          producer: {
            select: { id: true, name: true, displayName: true, avatar: true },
          },
          auctions: {
            where: {
              status: { in: ['ACTIVE', 'ENDING_SOON'] },
              startTime: { lte: now },
              endTime: { gt: now },
            },
            select: {
              id: true,
              currentBid: true,
              startPrice: true,
              buyNowPrice: true,
              status: true,
              endTime: true,
              totalBids: true,
              licenseType: true,
            },
            take: 1,
          },
        },
        take: 10,
      }),
    ])

    return NextResponse.json(
      {
        stats: {
          totalBeats,
          totalAuctions,
          totalProducers,
          totalBids,
          // Ventes et chiffre d'affaires : réservés à l'admin (non publics).
        },
        featuredProducers: featuredProducers.map((p) => ({
          id: p.id,
          name: p.displayName || p.name,
          avatar: p.avatar,
          bio: p.producerBio,
          totalBeats: p._count.beats,
          totalFollowers: 0,
        })),
        topGenres: topGenres.map((g) => ({
          name: g.genre,
          count: g._count,
        })),
        featuredBeats: featuredBeats.map((b) => {
          let streamUrl = b.audioUrl
          if (streamUrl) {
            const parsed = parseSupabaseUrl(streamUrl)
            if (parsed) {
              streamUrl = getStreamUrl(parsed.bucket, parsed.path)
            }
          }
          const offers = getDirectOffers(b, null)
          return {
            id: b.id,
            title: b.title,
            genre: b.genre,
            bpm: b.bpm,
            key: b.key,
            coverImage: b.coverImage,
            audioUrl: streamUrl,
            directPrice: getLowestOfferPrice(offers),
            licensePrices: Object.fromEntries(offers.map(({ type, price }) => [type, price])),
            producer: {
              id: b.producer.id,
              name: b.producer.displayName || b.producer.name,
              avatar: b.producer.avatar,
            },
            auction: b.auctions[0] || null,
          }
        }),
        nouveautesBeats: await getNouveautesPreview(),
      },
      {
        headers: {
          // Les données publiques restent fraîches tout en évitant de refaire
          // toutes les requêtes SQL à chaque ouverture mobile de l'accueil.
          'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120',
        },
      }
    )
  } catch (error) {
    console.error('Homepage API error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

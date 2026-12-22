// ─── Enchères en live (TikTok du studio) ───
// Une enchère « live » est une enchère classique, simplement très courte
// (10 à 30 min) et lancée par l'admin pendant un live. Ce module fournit
// l'instantané public affiché à l'écran du live (overlay).

import { prisma } from '@/lib/prisma'

export const LIVE_DURATIONS_MINUTES = [10, 15, 30] as const
export type LiveDurationMinutes = (typeof LIVE_DURATIONS_MINUTES)[number]

export function isLiveDuration(value: unknown): value is LiveDurationMinutes {
  return LIVE_DURATIONS_MINUTES.includes(value as LiveDurationMinutes)
}

// Statuts pendant lesquels on peut encore enchérir.
export const ENGAGED_AUCTION_STATUSES = ['ACTIVE', 'ENDING_SOON', 'SCHEDULED'] as const

/**
 * Pseudo affiché à l'écran : jamais le nom complet ni l'email.
 * - pseudo public (displayName) s'il existe ;
 * - sinon les 2 premières lettres du nom suivies de « *** ».
 */
export function maskBidderName(
  displayName: string | null | undefined,
  name: string | null | undefined
): string {
  const pseudo = displayName?.trim()
  if (pseudo) return pseudo.slice(0, 24)
  const base = name?.trim()
  if (!base) return 'Anonyme'
  return `${base.slice(0, 2)}***`
}

export type LiveSnapshot = {
  id: string
  status: string
  currentBid: number
  startPrice: number
  bidIncrement: number
  minNextBid: number
  totalBids: number
  endTime: string
  serverNow: string
  lastBidder: string | null
  winner: string | null
  beat: {
    title: string
    genre: string
    bpm: number
    coverImage: string | null
    producer: string
  }
}

export async function getLiveSnapshot(auctionId: string, now = new Date()): Promise<LiveSnapshot | null> {
  const auction = await prisma.auction.findUnique({
    where: { id: auctionId },
    select: {
      id: true,
      status: true,
      currentBid: true,
      startPrice: true,
      bidIncrement: true,
      totalBids: true,
      endTime: true,
      winner: { select: { displayName: true, name: true } },
      bids: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { user: { select: { displayName: true, name: true } } },
      },
      beat: {
        select: {
          title: true,
          genre: true,
          bpm: true,
          coverImage: true,
          producer: { select: { displayName: true, name: true } },
        },
      },
    },
  })

  // Une enchère annulée ou en attente de validation n'est pas montrée.
  if (!auction || ['CANCELLED', 'PENDING_APPROVAL'].includes(auction.status)) return null

  const lastBid = auction.bids[0]

  return {
    id: auction.id,
    status: auction.status,
    currentBid: auction.currentBid,
    startPrice: auction.startPrice,
    bidIncrement: auction.bidIncrement,
    // Même règle que l'API d'enchère : mise actuelle + pas d'enchère.
    minNextBid: auction.currentBid + auction.bidIncrement,
    totalBids: auction.totalBids,
    endTime: auction.endTime.toISOString(),
    serverNow: now.toISOString(),
    lastBidder: lastBid ? maskBidderName(lastBid.user.displayName, lastBid.user.name) : null,
    winner: auction.winner ? maskBidderName(auction.winner.displayName, auction.winner.name) : null,
    beat: {
      title: auction.beat.title,
      genre: auction.beat.genre,
      bpm: auction.beat.bpm,
      coverImage: auction.beat.coverImage ?? null,
      producer: auction.beat.producer.displayName || auction.beat.producer.name || '318',
    },
  }
}

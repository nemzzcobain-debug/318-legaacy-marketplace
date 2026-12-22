// ─── Enchères en live (admin uniquement) ───
// GET  : liste des beats qu'on peut passer en live pendant un TikTok LIVE.
// POST : lance une enchère courte (10, 15 ou 30 min) sur l'un d'eux.
//
// Deux cas :
//  1. Le beat a déjà une enchère programmée/en cours SANS aucune mise :
//     on la « raccourcit » pour qu'elle se joue pendant le live (mêmes prix,
//     mêmes conditions que celles fixées par le beatmaker).
//  2. Le beat est en mode enchère, validé, avec stems, sans enchère engagée :
//     on crée une nouvelle enchère en reprenant les prix de sa dernière enchère
//     (ou ceux saisis par l'admin).
// Une enchère qui a déjà reçu des mises n'est jamais modifiée.

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { ENGAGED_AUCTION_STATUSES, isLiveDuration } from '@/lib/live-auction'

export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.318marketplace.com'

async function requireAdmin() {
  const session = await getServerSession(authOptions)
  return session?.user?.role === 'ADMIN' ? session : null
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  const beats = await prisma.beat.findMany({
    where: {
      status: 'ACTIVE',
      saleMode: 'AUCTION',
      producer: { producerStatus: 'APPROVED' },
    },
    select: {
      id: true,
      title: true,
      genre: true,
      bpm: true,
      coverImage: true,
      stemsUrl: true,
      stemsFiles: true,
      producer: { select: { displayName: true, name: true } },
      auctions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          totalBids: true,
          startPrice: true,
          reservePrice: true,
          bidIncrement: true,
          startTime: true,
          endTime: true,
        },
      },
    },
    orderBy: { createdAt: 'desc' },
    take: 100,
  })

  const candidates = beats.map((beat) => {
    const last = beat.auctions[0] ?? null
    const engaged = !!last && (ENGAGED_AUCTION_STATUSES as readonly string[]).includes(last.status)
    const hasStems = !!(beat.stemsUrl || beat.stemsFiles)
    let eligible = true
    let reason: string | null = null
    if (!hasStems) {
      eligible = false
      reason = 'Stems manquants'
    } else if (engaged && last.totalBids > 0) {
      eligible = false
      reason = 'Enchère déjà en cours avec des mises'
    }
    return {
      beatId: beat.id,
      title: beat.title,
      genre: beat.genre,
      bpm: beat.bpm,
      coverImage: beat.coverImage,
      producer: beat.producer.displayName || beat.producer.name,
      eligible,
      reason,
      mode: engaged ? 'RESCHEDULE' : 'CREATE',
      lastAuction: last,
    }
  })

  return NextResponse.json({ candidates })
}

export async function POST(request: NextRequest) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: 'Non autorisé' }, { status: 403 })
  }

  let body: Record<string, unknown>
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Requête invalide' }, { status: 400 })
  }

  const beatId = typeof body.beatId === 'string' ? body.beatId : ''
  const durationMinutes = Number(body.durationMinutes)
  if (!beatId || !isLiveDuration(durationMinutes)) {
    return NextResponse.json(
      { error: 'Choisis un beat et une durée de 10, 15 ou 30 minutes.' },
      { status: 400 }
    )
  }

  const optionalPrice = (value: unknown) => {
    if (value === undefined || value === null || value === '') return undefined
    const n = Number(value)
    return Number.isFinite(n) && n >= 1 && n <= 100000 ? Math.round(n * 100) / 100 : NaN
  }
  const startPriceInput = optionalPrice(body.startPrice)
  const incrementInput = optionalPrice(body.bidIncrement)
  if (Number.isNaN(startPriceInput) || Number.isNaN(incrementInput)) {
    return NextResponse.json({ error: 'Prix invalide (entre 1 et 100 000 €).' }, { status: 400 })
  }

  const beat = await prisma.beat.findFirst({
    where: {
      id: beatId,
      status: 'ACTIVE',
      saleMode: 'AUCTION',
      producer: { producerStatus: 'APPROVED' },
    },
    select: {
      id: true,
      title: true,
      producerId: true,
      stemsUrl: true,
      stemsFiles: true,
      auctions: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: {
          id: true,
          status: true,
          totalBids: true,
          startPrice: true,
          reservePrice: true,
          bidIncrement: true,
        },
      },
    },
  })
  if (!beat) {
    return NextResponse.json(
      { error: 'Beat introuvable, non validé ou pas en mode enchère.' },
      { status: 404 }
    )
  }
  if (!beat.stemsUrl && !beat.stemsFiles) {
    return NextResponse.json({ error: 'Ce beat n’a pas de stems.' }, { status: 400 })
  }

  const now = new Date()
  const endTime = new Date(now.getTime() + durationMinutes * 60_000)
  const last = beat.auctions[0]
  const engaged = !!last && (ENGAGED_AUCTION_STATUSES as readonly string[]).includes(last.status)

  let auctionId: string

  if (engaged) {
    // Cas 1 : on raccourcit l'enchère existante, uniquement si personne n'a misé.
    const updated = await prisma.auction.updateMany({
      where: {
        id: last.id,
        totalBids: 0,
        status: { in: [...ENGAGED_AUCTION_STATUSES] },
      },
      data: {
        startTime: now,
        endTime,
        status: 'ACTIVE',
        ...(startPriceInput !== undefined
          ? { startPrice: startPriceInput, currentBid: startPriceInput }
          : {}),
        ...(incrementInput !== undefined ? { bidIncrement: incrementInput } : {}),
      },
    })
    if (updated.count === 0) {
      return NextResponse.json(
        { error: 'Cette enchère a déjà reçu des mises : impossible de la passer en live.' },
        { status: 409 }
      )
    }
    auctionId = last.id
  } else {
    // Cas 2 : nouvelle enchère, aux prix de la dernière enchère du beatmaker.
    const startPrice = startPriceInput ?? last?.startPrice ?? null
    if (!startPrice) {
      return NextResponse.json(
        { error: 'Indique un prix de départ pour ce beat.' },
        { status: 400 }
      )
    }
    const created = await prisma.auction.create({
      data: {
        beatId: beat.id,
        startPrice,
        currentBid: startPrice,
        reservePrice: last?.reservePrice ?? null,
        bidIncrement: incrementInput ?? last?.bidIncrement ?? 5,
        // Une enchère correspond toujours à la vente exclusive du beat.
        licenseType: 'EXCLUSIVE',
        startTime: now,
        endTime,
        status: 'ACTIVE',
      },
      select: { id: true },
    })
    auctionId = created.id
  }

  // Prévenir le beatmaker (sans bloquer si la notification échoue).
  await prisma.notification
    .create({
      data: {
        userId: beat.producerId,
        type: 'NEW_AUCTION',
        title: 'Ton beat passe en enchère live',
        message: `« ${beat.title} » est mis aux enchères en direct sur le TikTok de 318 LEGAACY Studio pendant ${durationMinutes} minutes.`,
        link: `/auction/${auctionId}`,
      },
    })
    .catch((err) => console.warn('[LIVE] notification producteur échouée:', String(err)))

  return NextResponse.json(
    {
      auctionId,
      endTime: endTime.toISOString(),
      overlayUrl: `${siteUrl}/live/${auctionId}`,
      auctionUrl: `${siteUrl}/auction/${auctionId}`,
    },
    { status: engaged ? 200 : 201 }
  )
}

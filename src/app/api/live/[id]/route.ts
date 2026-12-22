// GET /api/live/[id] — instantané public d'une enchère pour l'écran du live.
// Aucune donnée privée : pseudo masqué, pas d'email, pas de lien de fichier.

import { NextResponse } from 'next/server'
import { getLiveSnapshot } from '@/lib/live-auction'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    if (!id || id.length > 64) {
      return NextResponse.json({ error: 'Enchère introuvable' }, { status: 404 })
    }

    const snapshot = await getLiveSnapshot(id)
    if (!snapshot) {
      return NextResponse.json({ error: 'Enchère introuvable' }, { status: 404 })
    }

    return NextResponse.json(snapshot, {
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    })
  } catch (error) {
    console.error('[LIVE] snapshot error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

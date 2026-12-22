import { NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { createClient } from '@supabase/supabase-js'
import OpenAI from 'openai'
import { COVER_STYLES } from '@/lib/cover-styles'

// DALL·E 3 a été arrêté par OpenAI le 12 mai 2026.
// Modèle modifiable sans redéployer de code si OpenAI le remplace à nouveau.
const COVER_MODEL = process.env.COVER_IMAGE_MODEL || 'gpt-image-2.6-sunburst'

// Une génération peut prendre plus d'une minute.
export const maxDuration = 180

// Init lazy : évite crash au build si OPENAI_API_KEY manque
function getOpenAI() {
  if (!process.env.OPENAI_API_KEY) return null
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
}

// SECURITY FIX H7: Quota par utilisateur pour la generation AI
// Max 5 générations par jour par utilisateur
const AI_DAILY_LIMIT = 5
const aiUsageMap = new Map<string, { count: number; resetAt: number }>()

function checkAiQuota(userId: string): { allowed: boolean; remaining: number } {
  const now = Date.now()
  const entry = aiUsageMap.get(userId)
  if (!entry || now > entry.resetAt) {
    aiUsageMap.set(userId, { count: 1, resetAt: now + 24 * 60 * 60 * 1000 })
    return { allowed: true, remaining: AI_DAILY_LIMIT - 1 }
  }
  if (entry.count >= AI_DAILY_LIMIT) {
    return { allowed: false, remaining: 0 }
  }
  entry.count++
  return { allowed: true, remaining: AI_DAILY_LIMIT - entry.count }
}

// Nettoyage periodique
setInterval(() => {
  const now = Date.now()
  for (const [key, val] of aiUsageMap) {
    if (now > val.resetAt) aiUsageMap.delete(key)
  }
}, 60_000)

// Une génération ratée ne doit pas consommer le quota du beatmaker.
function refundAiQuota(userId: string) {
  const entry = aiUsageMap.get(userId)
  if (entry && entry.count > 0) entry.count--
}

export async function POST(request: Request) {
  let chargedUserId: string | null = null
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
    }

    if (!process.env.OPENAI_API_KEY) {
      return NextResponse.json({ error: 'Service de génération non configuré' }, { status: 503 })
    }

    const { prompt, style } = await request.json()

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 3) {
      return NextResponse.json(
        { error: 'Décris ta cover en quelques mots (min 3 caractères)' },
        { status: 400 }
      )
    }

    if (prompt.length > 500) {
      return NextResponse.json(
        { error: 'Description trop longue (max 500 caractères)' },
        { status: 400 }
      )
    }

    // SECURITY FIX H7: Vérifier le quota AI
    const quota = checkAiQuota(session.user.id!)
    if (!quota.allowed) {
      return NextResponse.json(
        { error: `Limite de ${AI_DAILY_LIMIT} générations par jour atteinte. Réessayez demain.` },
        { status: 429 }
      )
    }
    chargedUserId = session.user.id!

    const stylePrompt = COVER_STYLES.find((s) => s.id === style)?.prompt ?? ''
    const fullPrompt = [
      `Square cover artwork for a rap instrumental. Subject: ${prompt.trim()}.`,
      stylePrompt,
      'One clear focal point, strong composition that stays readable at 60 pixels wide.',
      'It must look photographed, printed or made by hand by a graphic designer: real materials, real light, imperfections.',
      'Avoid glossy 3D shapes, purple and blue neon gradients, floating particles, symmetrical digital abstractions and mockups of a record sleeve.',
      'Only include text if the subject asks for it between quotes. No watermark, no brand logo, no real person, no existing character.',
    ]
      .filter(Boolean)
      .join(' ')

    const openai = getOpenAI()!
    const response = await openai.images.generate({
      model: COVER_MODEL,
      prompt: fullPrompt,
      n: 1,
      size: '1024x1024',
      quality: 'medium',
      output_format: 'webp',
      output_compression: 88,
    })

    const image = response.data?.[0]?.b64_json
    if (!image) throw new Error('Réponse sans image')

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
    const fileName = `${session.user.id}/${Date.now()}-cover-ai.webp`
    const { error: uploadError } = await supabase.storage
      .from('covers')
      .upload(fileName, Buffer.from(image, 'base64'), {
        contentType: 'image/webp',
        upsert: false,
      })
    if (uploadError) throw uploadError

    const { data: publicData } = supabase.storage.from('covers').getPublicUrl(fileName)

    return NextResponse.json({
      imageUrl: publicData.publicUrl,
      remainingGenerations: quota.remaining,
    })
  } catch (error: unknown) {
    if (chargedUserId) refundAiQuota(chargedUserId)
    console.error('AI cover generation error:', error)

    // Gérer les erreurs spécifiques d'OpenAI
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      (error as { status: number }).status === 400
    ) {
      return NextResponse.json(
        {
          error: 'Le contenu demandé ne peut pas être généré. Essaie une autre description.',
        },
        { status: 400 }
      )
    }

    // 403 : organisation OpenAI non vérifiée. 404 : modèle retiré.
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      [401, 403, 404].includes((error as { status: number }).status)
    ) {
      return NextResponse.json(
        { error: 'Le générateur est indisponible pour le moment. Ajoute ta propre image.' },
        { status: 503 }
      )
    }

    return NextResponse.json({ error: 'Erreur serveur lors de la génération' }, { status: 500 })
  }
}

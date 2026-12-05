import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { PUBLIC_BEAT_WHERE } from '@/lib/public-catalog'

interface Props {
  params: Promise<{ id: string }>
  children: React.ReactNode
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.318marketplace.com'

  try {
    const producer = await prisma.user.findUnique({
      where: { id },
      select: {
        name: true,
        displayName: true,
        producerBio: true,
        bio: true,
        rating: true,
        producerStatus: true,
        _count: { select: { beats: { where: PUBLIC_BEAT_WHERE }, followers: true } },
      },
    })

    if (!producer || producer.producerStatus !== 'APPROVED') {
      return {
        title: 'Producteur non trouvé',
        robots: { index: false, follow: false },
      }
    }

    const name = producer.displayName || producer.name
    const title = `${name} — Producteur vérifié sur 318 LEGAACY`
    const bio = producer.producerBio || producer.bio || ''
    const description = `${name} est producteur vérifié sur 318 LEGAACY. ${producer._count.beats} beats, ${producer._count.followers} abonnés.${bio ? ' ' + bio.slice(0, 120) : ''}`
    const ogUrl = `${siteUrl}/api/og?title=${encodeURIComponent(name)}&producer=${encodeURIComponent('Producteur vérifié')}`

    return {
      title,
      description,
      openGraph: {
        title,
        description,
        url: `${siteUrl}/producer/${id}`,
        siteName: '318 LEGAACY Marketplace',
        type: 'profile',
        locale: 'fr_FR',
        images: [{ url: ogUrl, width: 1200, height: 630, alt: name }],
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
        images: [ogUrl],
      },
      alternates: {
        canonical: `${siteUrl}/producer/${id}`,
      },
    }
  } catch {
    return {
      title: '318 LEGAACY — Producteur',
      robots: { index: false, follow: false },
    }
  }
}

export default function ProducerLayout({ children }: Props) {
  return children
}

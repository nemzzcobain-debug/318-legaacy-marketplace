import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { PUBLIC_BEAT_WHERE } from '@/lib/public-catalog'
import ProducerClient from './ProducerClient'
import { ProducerJsonLd } from '@/components/seo/JsonLd'

interface Props {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  try {
    const { id } = await params
    const producer = await prisma.user.findUnique({
      where: { id, producerStatus: 'APPROVED' },
      select: {
        id: true,
        name: true,
        displayName: true,
        avatar: true,
        producerBio: true,
        bio: true,
      },
    })

    if (!producer) {
      return {
        title: { absolute: 'Producteur non trouvé | 318 LEGAACY' },
        description: 'Ce profil producteur n’est pas disponible publiquement.',
        robots: { index: false, follow: false },
      }
    }

    const displayName = producer.displayName || producer.name
    const title = `${displayName} - Producteur | 318 LEGAACY`
    const bio = producer.producerBio || producer.bio
    const description = bio
      ? bio.substring(0, 160)
      : `Découvrez les beats de ${displayName} sur 318 LEGAACY Marketplace. Un producteur de beats professionnel.`

    return {
      title: { absolute: title },
      description,
      openGraph: {
        title,
        description,
        url: `/producer/${id}`,
        type: 'profile',
        images: producer.avatar
          ? [
              {
                url: producer.avatar,
                width: 400,
                height: 400,
                alt: displayName,
              },
            ]
          : undefined,
      },
      twitter: {
        card: 'summary',
        title,
        description,
        images: producer.avatar ? [producer.avatar] : undefined,
      },
    }
  } catch (error) {
    console.error('Error generating metadata for producer:', error)
    return {
      title: { absolute: 'Producteur | 318 LEGAACY' },
      description: 'Découvrez les producteurs de beats sur 318 LEGAACY Marketplace',
    }
  }
}

interface ProducerPageProps {
  params: Promise<{ id: string }>
}

export default async function ProducerPage({ params }: ProducerPageProps) {
  const { id } = await params
  let jsonLdData = null

  try {
    const producer = await prisma.user.findUnique({
      where: { id, producerStatus: 'APPROVED' },
      select: {
        id: true,
        name: true,
        displayName: true,
        avatar: true,
        bio: true,
        producerBio: true,
        rating: true,
        _count: {
          select: { beats: { where: PUBLIC_BEAT_WHERE }, followers: true },
        },
      },
    })

    if (producer) {
      jsonLdData = {
        producer: {
          id: producer.id,
          name: producer.name,
          displayName: producer.displayName,
          avatar: producer.avatar,
          bio: producer.producerBio || producer.bio,
          rating: producer.rating,
        },
        totalBeats: producer._count.beats,
        totalFollowers: producer._count.followers,
      }
    }
  } catch {}

  return (
    <>
      {jsonLdData && (
        <ProducerJsonLd
          producer={jsonLdData.producer}
          totalBeats={jsonLdData.totalBeats}
          totalFollowers={jsonLdData.totalFollowers}
        />
      )}
      <ProducerClient producerId={id} />
    </>
  )
}

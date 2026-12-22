// /live/[id] — écran à afficher pendant un TikTok LIVE (source navigateur
// dans OBS / TikTok LIVE Studio). Prix, compte à rebours, dernier
// enchérisseur et QR code vers l'enchère, mis à jour en direct.
//   ?fond=transparent  → fond transparent pour superposer à la caméra.

import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { getLiveSnapshot } from '@/lib/live-auction'
import LiveOverlay from './LiveOverlay'

export const dynamic = 'force-dynamic'

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://www.318marketplace.com'

export const metadata: Metadata = {
  title: { absolute: 'Enchère en direct | 318 LEGAACY' },
  robots: { index: false, follow: false },
}

type Props = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ fond?: string }>
}

export default async function LivePage({ params, searchParams }: Props) {
  const { id } = await params
  const { fond } = await searchParams

  const snapshot = await getLiveSnapshot(id)
  if (!snapshot) notFound()

  const auctionUrl = `${siteUrl}/auction/${id}`
  const qrSvg = await QRCode.toString(auctionUrl, {
    type: 'svg',
    margin: 1,
    errorCorrectionLevel: 'M',
    color: { dark: '#0a0a0a', light: '#ffffff' },
  })

  return (
    <LiveOverlay
      initial={snapshot}
      qrSvg={qrSvg}
      siteLabel={siteUrl.replace(/^https?:\/\/(www\.)?/, '')}
      transparent={fond === 'transparent'}
    />
  )
}

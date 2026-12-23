import { redirect } from 'next/navigation'
import NouveautesClient from './NouveautesClient'

interface NouveautesPageProps {
  searchParams: Promise<{ beat?: string | string[] }>
}

export default async function NouveautesPage({ searchParams }: NouveautesPageProps) {
  const { beat } = await searchParams
  // Anciens liens (notifications, playlists) : l'achat se fait sur la fiche du beat.
  if (typeof beat === 'string' && /^[\w-]+$/.test(beat)) redirect(`/beat/${beat}`)
  return <NouveautesClient />
}

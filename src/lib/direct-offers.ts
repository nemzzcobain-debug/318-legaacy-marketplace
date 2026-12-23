import { calculateFinalPrice } from '@/lib/auction-price'
import { getConfiguredLicensePrices } from '@/lib/beat-pricing'
import { getLegacyBeatFileType } from '@/lib/legacy-beat-files'

export type DirectLicense = 'BASIC' | 'PREMIUM' | 'EXCLUSIVE'
export type DirectOffer = { type: DirectLicense; price: number }

interface DirectBeatRow {
  saleMode: string | null
  audioUrl: string | null
  audioOriginal: string | null
  audioWav: string | null
  stemsUrl: string | null
  stemsFiles: string | null
  priceMp3: number | null
  priceWav: number | null
  priceStems: number | null
}

/**
 * Licences vraiment achetables : fichier présent et prix connu. Même règle que
 * l'API d'achat, pour que le prix affiché soit toujours le prix payé.
 */
export function getDirectOffers(
  beat: DirectBeatRow,
  legacyBasePrice: number | null
): DirectOffer[] {
  const leasing = beat.saleMode === 'LEASING'
  const legacyFileType = getLegacyBeatFileType(beat.audioUrl)
  const prices = getConfiguredLicensePrices(beat)
  const available: Record<DirectLicense, boolean> = {
    BASIC: Boolean(beat.audioOriginal || legacyFileType === 'mp3'),
    PREMIUM: Boolean(beat.audioWav || legacyFileType === 'wav'),
    EXCLUSIVE: !leasing && Boolean(beat.stemsUrl || beat.stemsFiles),
  }
  return (['BASIC', 'PREMIUM', 'EXCLUSIVE'] as const).flatMap((type) => {
    // Prix fixé par le producteur, sinon ancien calcul (jamais en leasing).
    const price =
      prices[type] ??
      (!leasing && legacyBasePrice !== null ? calculateFinalPrice(legacyBasePrice, type) : null)
    return price !== null && available[type] ? [{ type, price }] : []
  })
}

export function getLowestOfferPrice(offers: DirectOffer[]): number | null {
  return offers.length ? Math.min(...offers.map(({ price }) => price)) : null
}

/**
 * Enchère : le gagnant paie exactement ce qu'il a misé, quelle que soit la licence.
 */
export function getAuctionPrice(bidAmount: number): number {
  return Math.round(bidAmount * 100) / 100
}

/**
 * Multiplicateurs des anciens beats en achat direct sans prix configuré.
 * Ne jamais les appliquer à une enchère.
 */
export const LICENSE_MULTIPLIERS = {
  BASIC: 1,
  PREMIUM: 2.5,
  EXCLUSIVE: 10,
}

/**
 * Calcule le prix final selon la licence
 */
export function calculateFinalPrice(bidAmount: number, licenseType: string): number {
  const multiplier = LICENSE_MULTIPLIERS[licenseType as keyof typeof LICENSE_MULTIPLIERS] || 1
  return Math.round(bidAmount * multiplier * 100) / 100
}

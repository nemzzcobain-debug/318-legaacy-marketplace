/**
 * Multiplicateurs de licence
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

import { describe, expect, it } from 'vitest'
import { isLiveDuration, maskBidderName } from '@/lib/live-auction'

describe('enchères live', () => {
  it('accepte seulement 10, 15 ou 30 minutes', () => {
    expect(isLiveDuration(10)).toBe(true)
    expect(isLiveDuration(15)).toBe(true)
    expect(isLiveDuration(30)).toBe(true)
    expect(isLiveDuration(5)).toBe(false)
    expect(isLiveDuration(60)).toBe(false)
    expect(isLiveDuration('15')).toBe(false)
  })

  it('affiche le pseudo public, jamais le nom complet', () => {
    expect(maskBidderName('DJ Kalem', 'Jean Dupont')).toBe('DJ Kalem')
    expect(maskBidderName('', 'Jean Dupont')).toBe('Je***')
    expect(maskBidderName(null, null)).toBe('Anonyme')
    expect(maskBidderName('x'.repeat(40), null)).toHaveLength(24)
  })
})

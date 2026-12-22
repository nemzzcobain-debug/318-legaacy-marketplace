import { describe, expect, it } from 'vitest'
import { cleanBeatTitle } from '@/lib/beat-title'
import { getAuctionPrice } from '@/lib/auction-price'

describe('titres affichés', () => {
  it.each([
    ['A night in Paris (Prod. By Massstabber) 148', 'Massstabber', 'A night in Paris'],
    ['Universal   135Bpm AMin   Waza', 'BadBoi Waza', 'Universal'],
    ['Pain   142Bpm Cmin   Waza Master', 'BadBoi Waza', 'Pain'],
    ['Stark - 140Bpm BMin - Waza', 'BadBoi Waza', 'Stark'],
    ['Last Samourai   144Bpm C#Min   Waza ', 'BadBoi Waza', 'Last Samourai'],
    ['REQUIEM 82BPM @brtzl @c2s', 'BRTZL', 'REQUIEM'],
    ['FRAN V1 115BPM PROD. BY SAYLENS', 'Saylens', 'FRAN V1'],
    ['Gilui942 - CHAQUE JOUR', 'Gilui942', 'CHAQUE JOUR'],
    ['JET SET   Db Major 105 Bpm @aftybeatz', 'ProdbyAfty', 'JET SET'],
    ['Quai 9', 'Kaizen', 'Quai 9'],
    ['NIGHTSHOW ', 'BRTZL', 'NIGHTSHOW'],
    ['318', 'Waza', '318'],
  ])('%s', (title, producer, expected) => {
    expect(cleanBeatTitle(title, producer)).toBe(expected)
  })
})

describe('prix d’une enchère', () => {
  it('est exactement la mise', () => {
    expect(getAuctionPrice(50)).toBe(50)
    expect(getAuctionPrice(72.505)).toBe(72.51)
  })
})

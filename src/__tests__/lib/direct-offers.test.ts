import { describe, expect, it } from 'vitest'
import { getDirectOffers, getLowestOfferPrice } from '@/lib/direct-offers'

const beat = {
  saleMode: 'AUCTION',
  audioUrl: null,
  audioOriginal: null,
  audioWav: 'beat.wav',
  stemsUrl: 'stems.zip',
  stemsFiles: null,
  priceMp3: 30,
  priceWav: 70,
  priceStems: 350,
}

describe('getDirectOffers', () => {
  it('n’annonce pas le prix d’une licence sans fichier', () => {
    const offers = getDirectOffers(beat, 20)
    expect(offers).toEqual([
      { type: 'PREMIUM', price: 70 },
      { type: 'EXCLUSIVE', price: 350 },
    ])
    expect(getLowestOfferPrice(offers)).toBe(70)
  })

  it('ne vend jamais l’exclusivité d’un beat non exclusif', () => {
    expect(getDirectOffers({ ...beat, saleMode: 'LEASING' }, 20)).toEqual([
      { type: 'PREMIUM', price: 70 },
    ])
  })

  it('sans offre, pas de prix', () => {
    expect(getLowestOfferPrice([])).toBeNull()
  })
})

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { afterLoginPath, clearPendingBid, readPendingBid, savePendingBid } from '@/lib/pending-bid'

describe('mise en attente', () => {
  beforeEach(() => {
    const store = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    })
  })

  it('ramène à l’enchère après la connexion', () => {
    expect(afterLoginPath('/marketplace')).toBe('/marketplace')
    savePendingBid({ auctionId: 'abc1', title: 'Therapy', amount: 190 })
    expect(readPendingBid()).toMatchObject({ amount: 190 })
    expect(afterLoginPath('/marketplace')).toBe('/auction/abc1')
    clearPendingBid()
    expect(readPendingBid()).toBeNull()
  })

  it('oublie une mise de plus de 24 h ou une adresse trafiquée', () => {
    const save = (value: object) => localStorage.setItem('318-pending-bid', JSON.stringify(value))
    save({ auctionId: 'abc1', title: 'T', amount: 190, savedAt: Date.now() - 25 * 3600_000 })
    expect(readPendingBid()).toBeNull()
    save({ auctionId: '../../ailleurs', title: 'T', amount: 190, savedAt: Date.now() })
    expect(afterLoginPath('/marketplace')).toBe('/marketplace')
  })
})

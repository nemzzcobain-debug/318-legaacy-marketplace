/**
 * Mise confirmée par un visiteur, en attente de son compte.
 * Gardée dans son navigateur : elle ne compte dans l'enchère qu'une fois validée
 * avec un compte. localStorage, car le lien de vérification d'email ouvre un autre onglet.
 */
export interface PendingBid {
  auctionId: string
  title: string
  amount: number
  savedAt: number
}

const KEY = '318-pending-bid'
const MAX_AGE = 24 * 60 * 60 * 1000

export function savePendingBid(bid: Omit<PendingBid, 'savedAt'>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...bid, savedAt: Date.now() }))
  } catch {}
}

export function readPendingBid(): PendingBid | null {
  try {
    const bid = JSON.parse(localStorage.getItem(KEY) || 'null') as PendingBid | null
    if (
      !bid ||
      !/^[\w-]+$/.test(bid.auctionId) ||
      !Number.isFinite(bid.amount) ||
      Date.now() - bid.savedAt > MAX_AGE
    ) {
      return null
    }
    return bid
  } catch {
    return null
  }
}

export function clearPendingBid() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
}

/** Page à ouvrir après la connexion : l'enchère en attente, sinon la page habituelle. */
export function afterLoginPath(fallback: string): string {
  const bid = readPendingBid()
  return bid ? `/auction/${bid.auctionId}` : fallback
}

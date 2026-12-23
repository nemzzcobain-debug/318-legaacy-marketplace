import { afterLoginPath } from '@/lib/pending-bid'

/** Page de connexion qui ramène ensuite à la page en cours. */
export function loginPath(): string {
  const current = window.location.pathname + window.location.search
  return `/login?callbackUrl=${encodeURIComponent(current)}`
}

/** N'accepte qu'une page de ce site : un lien piégé ne peut pas renvoyer ailleurs. */
export function safeCallback(value: string | null, origin: string): string | null {
  if (!value) return null
  try {
    const url = new URL(value, origin)
    if (url.origin !== origin) return null
    if (/^\/(login|register|onboarding|verify-email|api)(\/|$)/.test(url.pathname)) return null
    return url.pathname + url.search + url.hash
  } catch {
    return null
  }
}

/** Après la connexion : la page demandée, sinon la mise en attente, sinon les enchères. */
export function destinationAfterLogin(callbackUrl: string | null): string {
  return safeCallback(callbackUrl, window.location.origin) ?? afterLoginPath('/marketplace')
}

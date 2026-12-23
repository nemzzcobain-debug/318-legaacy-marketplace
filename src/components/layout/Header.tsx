'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { signOut, useSession } from 'next-auth/react'
import { ArrowLeft, Menu, Search, X } from 'lucide-react'
import NotificationBell from '@/components/notifications/NotificationBell'
import { useTheme } from '@/contexts/ThemeContext'
import { useLanguage } from '@/i18n/LanguageContext'

type OpenMenu = 'account' | 'nav' | null

export default function Header() {
  const pathname = usePathname()
  const router = useRouter()
  const { data: session, status } = useSession()
  const { t, locale, setLocale } = useLanguage()
  const { theme, toggleTheme } = useTheme()
  const [open, setOpen] = useState<OpenMenu>(null)
  const [query, setQuery] = useState('')
  const actionsRef = useRef<HTMLDivElement>(null)

  const user = session?.user as { name?: string | null; role?: string } | undefined
  const isAdmin = user?.role === 'ADMIN'
  const isProducer = user?.role === 'PRODUCER' || isAdmin
  const fr = locale === 'fr'

  useEffect(() => setOpen(null), [pathname])

  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!actionsRef.current?.contains(event.target as Node)) setOpen(null)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null)
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const navItems = [
    { href: '/marketplace', label: t('nav.auctionLots') },
    { href: '/nouveautes', label: t('nav.directBuy') },
    { href: '/producers', label: 'Beatmakers' },
    { href: '/producers/upload', label: fr ? 'Vendre' : 'Sell' },
  ]
  const isCurrent = (href: string) =>
    pathname === href ||
    (href === '/marketplace' && pathname.startsWith('/auction/')) ||
    (href === '/nouveautes' && pathname.startsWith('/beat/')) ||
    (href === '/producers' && pathname.startsWith('/producer/'))

  const accountItems = [
    { href: '/dashboard', label: fr ? 'Tableau de bord' : 'Dashboard' },
    ...(isAdmin ? [{ href: '/admin', label: 'Administration' }] : []),
    ...(isProducer
      ? [{ href: '/producers/upload', label: fr ? 'Uploader un beat' : 'Upload a beat' }]
      : []),
    { href: '/my-auctions', label: fr ? 'Mes enchères' : 'My auctions' },
    { href: '/purchases', label: fr ? 'Mes achats' : 'My purchases' },
    { href: '/watchlist', label: fr ? 'Favoris' : 'Favorites' },
    { href: '/playlists', label: 'Playlists' },
    { href: '/messages', label: 'Messages' },
    { href: '/profile/edit', label: fr ? 'Modifier mon profil' : 'Edit my profile' },
  ]

  const goBack = () => {
    if (window.history.length > 1) router.back()
    else router.push('/')
  }

  const themeLabel =
    theme === 'light' ? (fr ? 'Thème sombre' : 'Dark theme') : fr ? 'Thème clair' : 'Light theme'
  const preferences = (
    <>
      <button type="button" className="mi" onClick={() => setLocale(fr ? 'en' : 'fr')}>
        {fr ? 'English' : 'Français'}
      </button>
      <button type="button" className="mi" onClick={toggleTheme}>
        {themeLabel}
      </button>
    </>
  )

  return (
    <div className="s3 contents">
      <header className={pathname === '/' ? 'hd' : 'hd inner'}>
        <div className="w">
          {pathname !== '/' && (
            <button
              type="button"
              onClick={goBack}
              className="ib"
              aria-label={fr ? 'Revenir à la page précédente' : 'Go back'}
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <Link href="/" className="logo" aria-label="318 LEGAACY Marketplace, accueil">
            <b>318</b>
            <span>
              LEGAACY
              <br />
              Marketplace
            </span>
          </Link>

          <nav className="nav" aria-label="Navigation principale">
            {navItems.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={isCurrent(href) ? 'page' : undefined}>
                {label}
              </Link>
            ))}
          </nav>

          <form
            className="se"
            role="search"
            onSubmit={(event) => {
              event.preventDefault()
              if (query.trim()) router.push(`/marketplace?q=${encodeURIComponent(query.trim())}`)
            }}
          >
            <Search size={18} aria-hidden="true" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={fr ? 'Un titre, un beatmaker' : 'A title, a beatmaker'}
              aria-label={fr ? 'Rechercher' : 'Search'}
            />
          </form>

          <div className="ha" ref={actionsRef}>
            {isAdmin && (
              <Link href="/admin" className="ib dk">
                Admin
              </Link>
            )}
            {isProducer && (
              <Link href="/producers/upload" className="btn s dk">
                {fr ? 'Uploader un beat' : 'Upload a beat'}
              </Link>
            )}

            {session ? (
              <>
                <NotificationBell />
                <div className="mwrap">
                  <button
                    type="button"
                    className="me"
                    aria-haspopup="true"
                    aria-expanded={open === 'account'}
                    aria-label={fr ? 'Mon compte' : 'My account'}
                    onClick={() => setOpen(open === 'account' ? null : 'account')}
                  >
                    {(user?.name?.trim().split(/\s+/)[0] || (fr ? 'Compte' : 'Account')).slice(
                      0,
                      12
                    )}
                  </button>
                  {open === 'account' && (
                    <nav className="menu" aria-label={fr ? 'Mon compte' : 'My account'}>
                      {accountItems.map(({ href, label }) => (
                        <Link key={href} href={href} onClick={() => setOpen(null)}>
                          {label}
                        </Link>
                      ))}
                      <hr />
                      {preferences}
                      <hr />
                      <button
                        type="button"
                        className="mi"
                        onClick={() => signOut({ callbackUrl: '/' })}
                      >
                        {fr ? 'Déconnexion' : 'Log out'}
                      </button>
                    </nav>
                  )}
                </div>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="ib dk"
                  onClick={() => setLocale(fr ? 'en' : 'fr')}
                  aria-label={fr ? 'Switch to English' : 'Passer en français'}
                >
                  {fr ? 'EN' : 'FR'}
                </button>
                {status !== 'loading' && (
                  <>
                    <Link href="/register" className="ib dk">
                      {t('nav.register')}
                    </Link>
                    <Link href="/login" className="btn s f">
                      {t('nav.login')}
                    </Link>
                  </>
                )}
              </>
            )}

            <div className="mwrap">
              <button
                type="button"
                className="ib bu"
                aria-expanded={open === 'nav'}
                aria-label={t(open === 'nav' ? 'nav.closeMenu' : 'nav.openMenu')}
                onClick={() => setOpen(open === 'nav' ? null : 'nav')}
              >
                {open === 'nav' ? <X size={22} /> : <Menu size={22} />}
              </button>
              {open === 'nav' && (
                <nav className="menu" aria-label="Navigation mobile">
                  {navItems.map(({ href, label }) => (
                    <Link key={href} href={href} onClick={() => setOpen(null)}>
                      {label}
                    </Link>
                  ))}
                  <Link href="/playlists" onClick={() => setOpen(null)}>
                    Playlists
                  </Link>
                  {isAdmin && (
                    <Link href="/admin" onClick={() => setOpen(null)}>
                      Administration
                    </Link>
                  )}
                  {!session && (
                    <Link href="/register" onClick={() => setOpen(null)}>
                      {t('nav.register')}
                    </Link>
                  )}
                  <hr />
                  {preferences}
                </nav>
              )}
            </div>
          </div>
        </div>
      </header>
    </div>
  )
}

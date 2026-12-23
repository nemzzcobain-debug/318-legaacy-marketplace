'use client'

import Link from 'next/link'
import { useTranslation } from '@/i18n/LanguageContext'

interface AuthShellProps {
  title: string
  intro?: React.ReactNode
  children: React.ReactNode
}

/** Cadre des pages de compte : une seule tâche, sans menu pour ne pas distraire. */
export default function AuthShell({ title, intro, children }: AuthShellProps) {
  const fr = useTranslation().locale === 'fr'
  return (
    <div className="s3 page auth">
      <header className="w">
        <Link href="/" className="logo" aria-label="318 LEGAACY Marketplace, accueil">
          <b>318</b>
          <span>
            LEGAACY
            <br />
            Marketplace
          </span>
        </Link>
      </header>
      <main id="main-content" className="w">
        <div className="card">
          <h1 className="ttl">{title}</h1>
          {intro && <p className="lead">{intro}</p>}
          {children}
        </div>
        <p className="side d" aria-hidden="true">
          {(fr
            ? ['Enchéris.', 'Remporte.', 'Crée ton hit.']
            : ['Bid.', 'Win.', 'Make your hit.']
          ).map((line) => (
            <span key={line}>{line}</span>
          ))}
        </p>
      </main>
    </div>
  )
}

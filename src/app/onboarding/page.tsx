'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useSession } from 'next-auth/react'
import PendingBidNote from '@/components/auction/PendingBidNote'
import AuthShell from '@/components/layout/AuthShell'
import RoleChoice, { type AccountRole } from '@/components/ui/RoleChoice'
import { useTranslation } from '@/i18n/LanguageContext'
import { afterLoginPath } from '@/lib/pending-bid'

/** Première connexion avec Google : on demande juste si la personne achète ou vend. */
export default function OnboardingPage() {
  const router = useRouter()
  const { data: session, status, update } = useSession()
  const fr = useTranslation().locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const [role, setRole] = useState<AccountRole>('ARTIST')
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [applied, setApplied] = useState(false)
  const submitting = useRef(false)

  const user = session?.user
  const isAdmin = user?.role === 'ADMIN'
  const isNew = Boolean(user?.needsOnboarding) && !isAdmin
  const askName = !user?.name || user.name.length < 2

  // Un compte déjà en place ne repasse pas ici : il perdrait son statut de beatmaker.
  useEffect(() => {
    if (status === 'loading' || submitting.current || applied) return
    if (status === 'unauthenticated') router.replace('/login')
    else if (!isNew) router.replace(isAdmin ? '/admin' : afterLoginPath('/marketplace'))
  }, [status, isNew, isAdmin, applied, router])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    submitting.current = true
    try {
      const response = await fetch('/api/auth/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, name: name.trim() || undefined }),
      })
      const data = await response.json()
      if (response.ok) {
        if (role === 'PRODUCER' && !data.redirectTo) setApplied(true)
        await update({ role: data.user.role, needsOnboarding: false })
        if (role === 'PRODUCER' && !data.redirectTo) return
        router.replace(data.redirectTo ?? afterLoginPath('/marketplace'))
        router.refresh()
        return
      }
      setError(data.error || l('Non enregistré, réessaie.', 'Not saved, try again.'))
    } catch {
      setError(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    }
    submitting.current = false
    setLoading(false)
  }

  if (applied) {
    return (
      <AuthShell
        title={l('Candidature envoyée', 'Application sent')}
        intro={l(
          'L’équipe 318 regarde ton profil. Tu recevras un email dès que tu pourras vendre tes beats.',
          'The 318 team is reviewing your profile. You will get an email once you can sell your beats.'
        )}
      >
        <Link className="btn f big" href="/profile/edit">
          {l('Compléter mon profil', 'Complete my profile')}
        </Link>
      </AuthShell>
    )
  }
  if (!isNew && !loading) {
    return (
      <AuthShell title={l('Un instant', 'One moment')}>
        <p role="status" className="lead">
          {l('On t’emmène au bon endroit…', 'Taking you to the right place…')}
        </p>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title={l('Bienvenue', 'Welcome')}
      intro={l('Une dernière question.', 'One last question.')}
    >
      <PendingBidNote fr={fr} />
      <form onSubmit={submit}>
        <RoleChoice value={role} onChange={setRole} fr={fr} />
        {askName && (
          <label className="em">
            {l('Nom d’artiste', 'Artist name')}
            <input
              type="text"
              autoComplete="nickname"
              minLength={2}
              maxLength={50}
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </label>
        )}
        {error && (
          <p role="alert" className="err">
            {error}
          </p>
        )}
        <button type="submit" className="btn f big" disabled={loading}>
          {loading ? l('Un instant…', 'One moment…') : l('Continuer', 'Continue')}
        </button>
      </form>
    </AuthShell>
  )
}

'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import PendingBidNote from '@/components/auction/PendingBidNote'
import AuthShell from '@/components/layout/AuthShell'
import PasswordField, { PASSWORD_RULE } from '@/components/ui/PasswordField'
import RoleChoice, { type AccountRole } from '@/components/ui/RoleChoice'
import SocialLoginButtons from '@/components/ui/SocialLoginButtons'
import { useTranslation } from '@/i18n/LanguageContext'
import { readPendingBid } from '@/lib/pending-bid'

export default function RegisterPage() {
  const router = useRouter()
  const fr = useTranslation().locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const [role, setRole] = useState<AccountRole>('ARTIST')
  const [hasBid, setHasBid] = useState(false)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // Celui qui vient de miser est un acheteur : une question de moins.
  useEffect(() => setHasBid(Boolean(readPendingBid())), [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (name.trim().length < 2) {
      return setError(
        l('Entre un nom d’au moins 2 lettres.', 'Enter a name of at least 2 letters.')
      )
    }
    if (!PASSWORD_RULE.test(password)) {
      return setError(
        l(
          'Ton mot de passe doit contenir 8 caractères, une majuscule, une minuscule et un chiffre.',
          'Your password needs 8 characters, an uppercase letter, a lowercase letter and a number.'
        )
      )
    }
    setLoading(true)
    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
      })
      const data = await response.json()
      if (response.ok) {
        router.push(`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`)
        return
      }
      setError(data.error || l('Compte non créé, réessaie.', 'Account not created, try again.'))
    } catch {
      setError(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    }
    setLoading(false)
  }

  return (
    <AuthShell
      title={l('Crée ton compte', 'Create your account')}
      intro={hasBid ? undefined : l('Gratuit, en une minute.', 'Free, in a minute.')}
    >
      <PendingBidNote fr={fr} />
      <Suspense>
        <SocialLoginButtons fr={fr} />
      </Suspense>
      <p className="or">{l('ou avec ton email', 'or with your email')}</p>
      <form onSubmit={submit}>
        {!hasBid && <RoleChoice value={role} onChange={setRole} fr={fr} />}
        <label className="em">
          {l('Nom d’artiste', 'Artist name')}
          <input
            type="text"
            autoComplete="nickname"
            maxLength={50}
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
          />
        </label>
        <label className="em">
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </label>
        <PasswordField
          label={l('Mot de passe', 'Password')}
          value={password}
          onChange={setPassword}
          fr={fr}
          isNew
        />
        {error && (
          <p role="alert" className="err">
            {error}
          </p>
        )}
        <button type="submit" className="btn f big" disabled={loading}>
          {loading ? l('Création…', 'Creating…') : l('Créer mon compte', 'Create my account')}
        </button>
      </form>
      <div className="lks">
        <Link className="txt" href="/login">
          {l('J’ai déjà un compte', 'I already have an account')}
        </Link>
      </div>
    </AuthShell>
  )
}

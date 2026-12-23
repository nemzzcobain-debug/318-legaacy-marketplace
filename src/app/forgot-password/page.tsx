'use client'

import { useState } from 'react'
import Link from 'next/link'
import AuthShell from '@/components/layout/AuthShell'
import { useTranslation } from '@/i18n/LanguageContext'

export default function ForgotPasswordPage() {
  const fr = useTranslation().locale === 'fr'
  const l = (french: string, english: string) => (fr ? french : english)
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setLoading(true)
    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      const data = await response.json()
      if (response.ok) setSent(true)
      else setError(data.error || l('Demande non envoyée.', 'Request not sent.'))
    } catch {
      setError(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title={l('Mot de passe oublié', 'Forgot password')}
      intro={
        sent
          ? l(
              `Si un compte existe pour ${email.trim()}, un lien vient de partir. Il est valable une heure.`,
              `If an account exists for ${email.trim()}, a link is on its way. It works for one hour.`
            )
          : l(
              'Entre ton email, on t’envoie un lien pour en choisir un nouveau.',
              'Enter your email and we will send you a link to pick a new one.'
            )
      }
    >
      {!sent && (
        <form onSubmit={submit}>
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
          {error && (
            <p role="alert" className="err">
              {error}
            </p>
          )}
          <button type="submit" className="btn f big" disabled={loading}>
            {loading ? l('Envoi…', 'Sending…') : l('Recevoir le lien', 'Send me the link')}
          </button>
        </form>
      )}
      <div className="lks">
        <Link className="txt" href="/login">
          {l('Retour à la connexion', 'Back to log in')}
        </Link>
      </div>
    </AuthShell>
  )
}

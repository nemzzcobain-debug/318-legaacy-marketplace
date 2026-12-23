'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import PendingBidNote from '@/components/auction/PendingBidNote'
import AuthShell from '@/components/layout/AuthShell'
import { useTranslation } from '@/i18n/LanguageContext'

export default function VerifyEmailPage() {
  const fr = useTranslation().locale === 'fr'
  return (
    <AuthShell title={fr ? 'Regarde tes emails' : 'Check your inbox'}>
      <Suspense>
        <VerifyEmail fr={fr} />
      </Suspense>
    </AuthShell>
  )
}

function VerifyEmail({ fr }: { fr: boolean }) {
  const params = useSearchParams()
  const email = params.get('email')
  const token = params.get('token')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [wait, setWait] = useState(0)
  const l = (french: string, english: string) => (fr ? french : english)

  // Le serveur vérifie le lien reçu puis renvoie vers la connexion.
  useEffect(() => {
    if (token) {
      window.location.replace(`/api/auth/verify-email?token=${encodeURIComponent(token)}`)
    }
  }, [token])

  useEffect(() => {
    if (!wait) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const resend = async () => {
    setSending(true)
    try {
      const response = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      })
      const data = await response.json()
      if (response.ok) setWait(60)
      setMessage(
        response.ok
          ? l('Nouveau lien envoyé.', 'New link sent.')
          : data.error || l('Lien non envoyé, réessaie.', 'Link not sent, try again.')
      )
    } catch {
      setMessage(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    } finally {
      setSending(false)
    }
  }

  if (token) {
    return (
      <p role="status" className="lead">
        {l('On confirme ton email…', 'Confirming your email…')}
      </p>
    )
  }

  return (
    <>
      <p className="lead">
        {email
          ? l(
              `On vient d’envoyer un lien à ${email}. Ouvre-le pour activer ton compte.`,
              `We just sent a link to ${email}. Open it to activate your account.`
            )
          : l(
              'Ouvre le lien reçu par email pour activer ton compte.',
              'Open the link we emailed you to activate your account.'
            )}
      </p>
      <PendingBidNote fr={fr} />
      <p className="note">
        {l(
          'Rien reçu ? Regarde dans les spams. Le lien reste valable 24 heures.',
          'Nothing yet? Check your spam folder. The link works for 24 hours.'
        )}
      </p>
      {message && (
        <p role="status" className="ok">
          {message}
        </p>
      )}
      {email && (
        <button
          type="button"
          className="btn big"
          disabled={sending || wait > 0}
          onClick={() => void resend()}
        >
          {l('Renvoyer le lien', 'Send the link again')}
          {wait > 0 && ` (${wait} s)`}
        </button>
      )}
      <div className="lks">
        <Link className="txt" href="/login">
          {l('Mon email est confirmé, me connecter', 'My email is confirmed, log in')}
        </Link>
      </div>
    </>
  )
}

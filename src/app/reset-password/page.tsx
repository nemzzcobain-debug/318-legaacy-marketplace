'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import AuthShell from '@/components/layout/AuthShell'
import PasswordField, { PASSWORD_RULE } from '@/components/ui/PasswordField'
import { useTranslation } from '@/i18n/LanguageContext'

export default function ResetPasswordPage() {
  const fr = useTranslation().locale === 'fr'
  return (
    <AuthShell title={fr ? 'Nouveau mot de passe' : 'New password'}>
      <Suspense>
        <ResetForm fr={fr} />
      </Suspense>
    </AuthShell>
  )
}

function ResetForm({ fr }: { fr: boolean }) {
  const router = useRouter()
  const token = useSearchParams().get('token')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const l = (french: string, english: string) => (fr ? french : english)

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    if (!PASSWORD_RULE.test(password)) {
      return setError(
        l(
          'Il faut 8 caractères, une majuscule, une minuscule et un chiffre.',
          'You need 8 characters, an uppercase letter, a lowercase letter and a number.'
        )
      )
    }
    setLoading(true)
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password, confirmPassword: password }),
      })
      const data = await response.json()
      if (response.ok) {
        router.push('/login?reset=true')
        return
      }
      setError(data.error || l('Mot de passe non changé.', 'Password not changed.'))
    } catch {
      setError(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    }
    setLoading(false)
  }

  return (
    <>
      {token ? (
        <form onSubmit={submit}>
          <PasswordField
            label={l('Ton nouveau mot de passe', 'Your new password')}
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
            {loading ? l('Enregistrement…', 'Saving…') : l('Enregistrer', 'Save')}
          </button>
        </form>
      ) : (
        <p className="lead">{l('Ce lien n’est pas valable.', 'This link is not valid.')}</p>
      )}
      <div className="lks">
        <Link className="txt" href="/forgot-password">
          {l('Demander un nouveau lien', 'Ask for a new link')}
        </Link>
      </div>
    </>
  )
}

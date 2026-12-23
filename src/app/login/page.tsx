'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { signIn } from 'next-auth/react'
import PendingBidNote from '@/components/auction/PendingBidNote'
import AuthShell from '@/components/layout/AuthShell'
import PasswordField from '@/components/ui/PasswordField'
import SocialLoginButtons from '@/components/ui/SocialLoginButtons'
import { useTranslation } from '@/i18n/LanguageContext'
import { destinationAfterLogin } from '@/lib/login-path'

const LINK_ERRORS: Record<string, [string, string]> = {
  'invalid-token': [
    'Ce lien n’est plus valable. S’il a déjà servi, connecte-toi simplement.',
    'This link is no longer valid. If you already used it, just log in.',
  ],
  'token-expired': [
    'Ce lien a expiré. Connecte-toi pour en recevoir un nouveau.',
    'This link has expired. Log in to get a new one.',
  ],
  OAuthAccountNotLinked: [
    'Cet email a déjà un compte. Connecte-toi avec ton mot de passe.',
    'This email already has an account. Log in with your password.',
  ],
  AccessDenied: [
    'Ce compte n’a pas accès au site. Contacte l’équipe 318.',
    'This account cannot access the site. Contact the 318 team.',
  ],
}

export default function LoginPage() {
  const fr = useTranslation().locale === 'fr'
  return (
    <AuthShell title={fr ? 'Connexion' : 'Log in'}>
      <Suspense>
        <LoginForm fr={fr} />
      </Suspense>
    </AuthShell>
  )
}

function LoginForm({ fr }: { fr: boolean }) {
  const router = useRouter()
  const params = useSearchParams()
  const l = (french: string, english: string) => (fr ? french : english)
  const linkError = params.get('error')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(
    linkError
      ? l(
          ...(LINK_ERRORS[linkError] ?? [
            'La connexion n’a pas abouti. Réessaie.',
            'Login did not go through. Try again.',
          ])
        )
      : ''
  )
  const [unverified, setUnverified] = useState(false)
  const [loading, setLoading] = useState(false)

  const notice =
    params.get('verified') === 'true'
      ? l(
          'Ton email est confirmé. Connecte-toi pour finir.',
          'Your email is confirmed. Log in to finish.'
        )
      : params.get('reset') === 'true'
        ? l('Ton mot de passe est changé. Connecte-toi.', 'Your password is changed. Log in.')
        : ''

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError('')
    setUnverified(false)
    setLoading(true)
    try {
      const result = await signIn('credentials', {
        email: email.trim(),
        password,
        redirect: false,
      })
      if (!result?.error) {
        router.push(destinationAfterLogin(params.get('callbackUrl')))
        router.refresh()
        return
      }
      if (result.error === 'EMAIL_NOT_VERIFIED') setUnverified(true)
      else setError(result.error)
    } catch {
      setError(l('Erreur de connexion, réessaie.', 'Connection error, try again.'))
    }
    setLoading(false)
  }

  return (
    <>
      <PendingBidNote fr={fr} />
      {notice && !error && (
        <p role="status" className="ok">
          {notice}
        </p>
      )}
      <SocialLoginButtons fr={fr} />
      <p className="or">{l('ou avec ton email', 'or with your email')}</p>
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
        <PasswordField
          label={l('Mot de passe', 'Password')}
          value={password}
          onChange={setPassword}
          fr={fr}
        />
        {error && (
          <p role="alert" className="err">
            {error}
          </p>
        )}
        {unverified && (
          <p role="alert" className="err">
            {l(
              'Confirme d’abord ton email avec le lien reçu.',
              'First confirm your email with the link we sent.'
            )}{' '}
            <Link className="txt" href={`/verify-email?email=${encodeURIComponent(email.trim())}`}>
              {l('Renvoyer le lien', 'Send it again')}
            </Link>
          </p>
        )}
        <button type="submit" className="btn f big" disabled={loading}>
          {loading ? l('Connexion…', 'Logging in…') : l('Me connecter', 'Log in')}
        </button>
      </form>
      <div className="lks">
        <Link className="txt" href="/register">
          {l('Créer un compte', 'Create an account')}
        </Link>
        <Link className="txt" href="/forgot-password">
          {l('Mot de passe oublié', 'Forgot password')}
        </Link>
      </div>
    </>
  )
}

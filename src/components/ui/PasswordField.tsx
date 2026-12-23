'use client'

import { useState } from 'react'

export const PASSWORD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/

interface PasswordFieldProps {
  label: string
  value: string
  onChange: (value: string) => void
  fr: boolean
  /** Nouveau mot de passe : affiche la règle et prévient le gestionnaire de mots de passe. */
  isNew?: boolean
}

export default function PasswordField({ label, value, onChange, fr, isNew }: PasswordFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="em">
      <label htmlFor="password">{label}</label>
      <span className="pw">
        <input
          id="password"
          type={visible ? 'text' : 'password'}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          aria-describedby={isNew ? 'password-rule' : undefined}
          required
        />
        <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible}>
          {visible ? (fr ? 'Cacher' : 'Hide') : fr ? 'Voir' : 'Show'}
        </button>
      </span>
      {isNew && (
        <small id="password-rule">
          {fr
            ? '8 caractères minimum, avec une majuscule, une minuscule et un chiffre.'
            : 'At least 8 characters, with an uppercase letter, a lowercase letter and a number.'}
        </small>
      )}
    </div>
  )
}

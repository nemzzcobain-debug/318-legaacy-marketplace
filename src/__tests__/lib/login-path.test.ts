import { describe, expect, it } from 'vitest'
import { safeCallback } from '@/lib/login-path'

const site = 'https://www.318marketplace.com'

describe('safeCallback', () => {
  it('garde les pages du site', () => {
    expect(safeCallback('/checkout/a?x=1', site)).toBe('/checkout/a?x=1')
    expect(safeCallback(`${site}/profile/edit`, site)).toBe('/profile/edit')
  })
  it.each([
    'https://ailleurs.fr/login',
    '//ailleurs.fr',
    '/\\ailleurs.fr',
    'javascript:alert(1)',
    '/login?callbackUrl=/x',
    '/api/auth/signout',
    '',
  ])('refuse %s', (value) => expect(safeCallback(value, site)).toBeNull())
})

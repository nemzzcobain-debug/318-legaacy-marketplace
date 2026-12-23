import { describe, expect, it } from 'vitest'
import { formatTimeLeft } from '@/lib/time-left'

describe('formatTimeLeft', () => {
  it.each([
    [-5000, '00:00'],
    [891_000, '14:51'],
    [5_291_000, '1:28:11'],
    [189_981_000, '2 j 4:46:21'],
  ])('%i ms donne %s', (ms, text) => expect(formatTimeLeft(ms)).toBe(text))
})

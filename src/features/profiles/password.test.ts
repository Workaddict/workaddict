import { describe, expect, it } from 'vitest'
import { MIN_PASSWORD, newPasswordError, passwordStrength } from './password'

describe('password rules', () => {
  it('needs at least 10 characters', () => {
    expect(MIN_PASSWORD).toBe(10)
    expect(newPasswordError({ password: '123456789', confirm: '123456789' })).toBe('tooShort')
    expect(newPasswordError({ password: '1234567890', confirm: '1234567890' })).toBeNull()
  })

  it('reports two different entries', () => {
    expect(newPasswordError({ password: 'blue river lamp', confirm: 'blue river lam' })).toBe(
      'mismatch',
    )
  })

  it('rates strength as a hint', () => {
    expect(passwordStrength('aaaaaaaaaa')).toBe('weak')
    expect(passwordStrength('Abcdefgh12')).toBe('weak')
    expect(passwordStrength('Abcdefgh1234')).toBe('fair')
    expect(passwordStrength('blue river lamp')).toBe('strong')
    expect(passwordStrength('x'.repeat(20))).toBe('strong')
  })
})

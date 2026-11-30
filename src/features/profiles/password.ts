export const MIN_PASSWORD = 10

export type Strength = 'weak' | 'fair' | 'strong'

/** A rough hint only; it never blocks a password of the minimum length. */
export function passwordStrength(p: string): Strength {
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(p)).length
  const words = p.trim().split(/\s+/).length
  if (p.length >= 20 || (p.length >= 14 && (classes >= 3 || words >= 3))) return 'strong'
  if (p.length >= 12 && classes >= 2) return 'fair'
  return 'weak'
}

export interface NewPassword {
  password: string
  confirm: string
}

export const emptyNewPassword = (): NewPassword => ({ password: '', confirm: '' })

export function newPasswordError(v: NewPassword) {
  if (v.password.length < MIN_PASSWORD) return 'tooShort' as const
  if (v.password !== v.confirm) return 'mismatch' as const
  return null
}

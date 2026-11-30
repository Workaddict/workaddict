import { useState, type FormEvent, type ReactNode } from 'react'
import { useI18n } from '../../i18n'
import {
  emptyNewPassword,
  MIN_PASSWORD,
  newPasswordError,
  passwordStrength,
  type NewPassword,
} from './password'

/** A new password twice, with the minimum length and a strength hint. */
export function NewPasswordFields({
  value,
  onChange,
  showErrors,
  label,
}: {
  value: NewPassword
  onChange: (v: NewPassword) => void
  showErrors: boolean
  /** The first field's label; "New password" by default. */
  label?: string
}) {
  const { t } = useI18n()
  const error = newPasswordError(value)
  const strength = value.password ? passwordStrength(value.password) : null
  return (
    <div className="stack">
      <label className="field">
        <span>{label ?? t('profiles.newPassword')}</span>
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          value={value.password}
          onChange={(e) => onChange({ ...value, password: e.target.value })}
        />
      </label>
      <span className="muted small" aria-live="polite" style={{ marginTop: -6 }}>
        {t('profiles.minLength', { count: MIN_PASSWORD })}
        {strength && ` · ${t(`profiles.strength.${strength}`)}`}
      </span>
      <label className="field">
        <span>{t('profiles.confirmPassword')}</span>
        <input
          className="input"
          type="password"
          autoComplete="new-password"
          value={value.confirm}
          onChange={(e) => onChange({ ...value, confirm: e.target.value })}
        />
      </label>
      {showErrors && error && (
        <div className="banner banner-warning" role="alert">
          {t(`profiles.errors.${error}`, { count: MIN_PASSWORD })}
        </div>
      )}
    </div>
  )
}

/** A complete "new password" form: the vault password or an export file's password. */
export function NewPasswordForm({
  onSubmit,
  onCancel,
  submitLabel,
  intro,
  note,
  label,
}: {
  onSubmit: (password: string) => Promise<void>
  onCancel?: () => void
  submitLabel: string
  intro?: ReactNode
  /** Shown below the fields, e.g. that the password cannot be recovered. */
  note?: ReactNode
  label?: string
}) {
  const { t } = useI18n()
  const [value, setValue] = useState(emptyNewPassword)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (newPasswordError(value)) return
    setBusy(true)
    try {
      await onSubmit(value.password)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={(e) => void submit(e)}>
      {intro}
      <NewPasswordFields value={value} onChange={setValue} showErrors={tried} label={label} />
      {note}
      <div className="modal-actions">
        {onCancel && (
          <button type="button" className="btn" onClick={onCancel}>
            {t('common.cancel')}
          </button>
        )}
        <button className="btn btn-primary" disabled={busy}>
          {busy ? t('profiles.working') : submitLabel}
        </button>
      </div>
    </form>
  )
}

/** One password field for a vault with a password. */
export function UnlockForm({
  onUnlock,
  submitLabel,
  children,
}: {
  /** Resolves false for a wrong password. */
  onUnlock: (password: string) => Promise<boolean>
  submitLabel?: string
  children?: ReactNode
}) {
  const { t } = useI18n()
  const [password, setPassword] = useState('')
  const [wrong, setWrong] = useState(false)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setWrong(false)
    try {
      const ok = await onUnlock(password)
      if (!ok) setWrong(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="stack" onSubmit={(e) => void submit(e)}>
      <label className="field">
        <span>{t('profiles.password')}</span>
        <input
          className="input"
          type="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {wrong && (
        <div className="banner banner-warning" role="alert">
          {t('profiles.wrongPassword')}
        </div>
      )}
      <button className="btn btn-primary btn-lg" disabled={busy}>
        {busy ? t('profiles.working') : (submitLabel ?? t('profiles.unlock'))}
      </button>
      {children}
    </form>
  )
}

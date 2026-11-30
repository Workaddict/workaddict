import { useState } from 'react'
import { Modal } from '../../components/Modal'
import { useToast } from '../../components/Toasts'
import { useI18n } from '../../i18n'
import { useSessionData } from '../auth/AuthContext'
import { useVault } from './vaultStore'

/** "Stay signed in" was asked for, but this browser cannot store the key. */
export function NotSavedNotice() {
  const { t } = useI18n()
  const { notSaved } = useSessionData()
  if (!notSaved) return null
  return (
    <div className="banner banner-warning" role="note">
      {t('profiles.notSaved')}
    </div>
  )
}

/**
 * Asked once after a vault from "Ask on every visit" was unlocked with its old passphrase: keep
 * asking for the password, or remove it so the app opens without a prompt.
 */
export function PasswordQuestion() {
  const { t } = useI18n()
  const { askKeepPassword, vault } = useVault()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  if (!askKeepPassword) return null

  const answer = async (choice: 'keep' | 'remove') => {
    setBusy(true)
    try {
      await vault.answerPasswordQuestion(choice)
      if (choice === 'remove') toast.info(t('profiles.passwordRemoved'))
    } catch {
      toast.error(t('profiles.notSaved'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={t('profiles.questionTitle')}
      onClose={() => void answer('keep')}
      dismissible={!busy}
    >
      <div className="stack">
        <p>{t('profiles.questionText')}</p>
        <div className="modal-actions">
          <button className="btn" disabled={busy} onClick={() => void answer('remove')}>
            {t('profiles.removePassword')}
          </button>
          <button className="btn btn-primary" disabled={busy} onClick={() => void answer('keep')}>
            {t('profiles.keepPassword')}
          </button>
        </div>
      </div>
    </Modal>
  )
}

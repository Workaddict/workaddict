import type { ReactNode } from 'react'
import { useI18n } from '../../i18n'
import { ProfilePicker, UnlockScreen } from '../profiles/StartScreens'
import { useVault } from '../profiles/vaultStore'
import type { LogoutReason } from './AuthContext'

/** The unlock screen or the workspace picker in place of a logged-out page (see `useVaultGate`). */
export function VaultGateScreen({
  reason,
  notice,
  onPlainSignIn,
}: {
  reason?: LogoutReason
  notice?: ReactNode
  onPlainSignIn: () => void
}) {
  const { status } = useVault()
  return (
    <>
      {notice}
      {status === 'locked' ? (
        <UnlockScreen onPlainSignIn={onPlainSignIn} />
      ) : (
        <ProfilePicker reason={reason} onPlainSignIn={onPlainSignIn} />
      )}
    </>
  )
}

/** The warning for an invite link that could not be read. */
export function InvalidInviteNotice() {
  const { t } = useI18n()
  return (
    <div className="banner banner-warning" role="note">
      {t('onboarding.join.invalid')}
    </div>
  )
}

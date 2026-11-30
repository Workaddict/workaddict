import { useEffect, useRef } from 'react'
import { useOpenRecentProfile } from '../profiles/profileNav'
import { useVault } from '../profiles/vaultStore'

/**
 * Logged-out pages with a vault show the unlock screen of a locked password vault, or the
 * workspace picker of an unlocked one, unless the user chose to sign in without saving (`plain`).
 * Unlocking here or in another tab opens the last workspace.
 */
export function useVaultGate(plain: boolean) {
  const { status } = useVault()
  const openRecent = useOpenRecentProfile()
  const prevStatus = useRef(status)
  useEffect(() => {
    if (prevStatus.current === 'locked' && status === 'unlocked' && !plain) void openRecent()
    prevStatus.current = status
  }, [status, plain, openRecent])
  return !plain && (status === 'locked' || status === 'unlocked')
}

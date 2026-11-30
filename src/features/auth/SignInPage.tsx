import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SiteFooter } from '../../components/SiteFooter'
import { useI18n } from '../../i18n'
import { ImportDialog } from '../profiles/ImportExport'
import { useOpenRecentProfile } from '../profiles/profileNav'
import { useVault } from '../profiles/vaultStore'
import { useAuth } from './AuthContext'
import { PublicHeader } from './PublicHeader'
import { SignInForm } from './SignInForm'
import { InvalidInviteNotice, VaultGateScreen } from './VaultGate'
import { useVaultGate } from './useVaultGate'

/**
 * The sign-in page (`#/login`): only the sign-in form, in one centered card. With a vault, the
 * unlock screen or the workspace picker takes its place until the user signs in without saving.
 */
export function SignInPage({ notice }: { notice?: 'invalidInvite' }) {
  const { t } = useI18n()
  const { state } = useAuth()
  const location = useLocation()
  const reason = state.status === 'loggedOut' ? state.reason : undefined
  const { status: vaultStatus } = useVault()
  // "Sign in without saving" from the unlock screen or the workspace picker.
  const [plain, setPlain] = useState(
    () => (location.state as { plain?: boolean } | null)?.plain === true,
  )
  const gated = useVaultGate(plain)
  const [importing, setImporting] = useState(false)
  const openRecent = useOpenRecentProfile()
  const inviteNotice = notice === 'invalidInvite' && <InvalidInviteNotice />

  return (
    <div className="landing">
      <PublicHeader />
      <main className="signin-main">
        <Link to="/" className="ob-back">
          ← {t('login.backToStart')}
        </Link>
        {gated ? (
          <VaultGateScreen
            reason={reason}
            notice={inviteNotice}
            onPlainSignIn={() => setPlain(true)}
          />
        ) : (
          <SignInForm
            id="sign-in"
            className="card login-card"
            focus
            defaultSave={plain ? false : undefined}
            header={
              <>
                <h1 className="signin-title">{t('login.title')}</h1>
                {inviteNotice}
                {vaultStatus === 'unreadable' && (
                  <div className="banner banner-warning" role="note">
                    {t('profiles.deviceKeyLost')}
                  </div>
                )}
                {reason === 'sessionExpired' && (
                  <div className="banner banner-warning">{t('login.sessionExpired')}</div>
                )}
                {reason === 'unreachable' && (
                  <div className="banner banner-warning row">
                    <span>{t('login.errors.offline')}</span>
                    <span className="spacer" />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => window.location.reload()}
                    >
                      {t('common.retry')}
                    </button>
                  </div>
                )}
              </>
            }
            footer={() => (
              <>
                <p className="small">
                  {t('login.setupPrompt')} <Link to="/setup">{t('login.setupLink')}</Link>
                </p>
                {(vaultStatus === 'none' || vaultStatus === 'unreadable') && (
                  <p className="small">
                    {t('profiles.importPrompt')}{' '}
                    <button type="button" className="link-btn" onClick={() => setImporting(true)}>
                      {t('profiles.import')}
                    </button>
                  </p>
                )}
              </>
            )}
          />
        )}
      </main>
      {importing && (
        <ImportDialog onClose={() => setImporting(false)} onImported={() => void openRecent()} />
      )}
      <SiteFooter />
    </div>
  )
}

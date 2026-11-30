import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { SiteFooter } from '../../components/SiteFooter'
import { githubAppEnabled } from '../../config/github'
import { useI18n } from '../../i18n'
import { ImportDialog } from '../profiles/ImportExport'
import { useOpenRecentProfile } from '../profiles/profileNav'
import { useVault } from '../profiles/vaultStore'
import { useAuth } from './AuthContext'
import { GitHubSignInButton } from './GitHubSignInPage'
import { PublicHeader } from './PublicHeader'
import { signInAttempt } from './signInAttempt'
import { SignInForm } from './SignInForm'
import { InvalidInviteNotice, VaultGateScreen } from './VaultGate'
import { useVaultGate } from './useVaultGate'

interface SignInLocationState {
  plain?: boolean
  /** Back from the fix page ("Change token or repository"). */
  resume?: boolean
  /** "Sign in with a token instead" from another page. */
  tokenForm?: boolean
  /** The user cancelled on GitHub. */
  github?: 'denied'
}

/**
 * The sign-in page (`#/login`): "Sign in with GitHub" first, the token form behind "Sign in with a
 * token instead" (design D9). A build without a GitHub App shows only the token form. With a
 * vault, the unlock screen or the workspace picker takes its place until the user signs in
 * without saving.
 */
export function SignInPage({ notice }: { notice?: 'invalidInvite' }) {
  const { t } = useI18n()
  const { state } = useAuth()
  const location = useLocation()
  const nav = (location.state as SignInLocationState | null) ?? {}
  const reason = state.status === 'loggedOut' ? state.reason : undefined
  const { status: vaultStatus } = useVault()
  // "Sign in without saving" from the unlock screen or the workspace picker.
  const [plain, setPlain] = useState(() => nav.plain === true)
  const gated = useVaultGate(plain)
  const [importing, setImporting] = useState(false)
  const openRecent = useOpenRecentProfile()
  const inviteNotice = notice === 'invalidInvite' && <InvalidInviteNotice />
  const app = githubAppEnabled()
  // The token form opens by itself when the user comes back to it.
  const [showToken, setShowToken] = useState(
    () =>
      !app ||
      nav.tokenForm === true ||
      nav.resume === true ||
      signInAttempt.get()?.from === 'start',
  )

  const header = (
    <>
      <h1 className="signin-title">{t('login.title')}</h1>
      {inviteNotice}
      {nav.github === 'denied' && (
        <div className="banner banner-info" role="status">
          {t('github.denied')}
        </div>
      )}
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
          <button type="button" className="btn btn-sm" onClick={() => window.location.reload()}>
            {t('common.retry')}
          </button>
        </div>
      )}
    </>
  )

  const footer = (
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
  )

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
        ) : app ? (
          <div id="sign-in" className="card login-card stack">
            {header}
            <GitHubSignInButton context={{ from: 'start' }} />
            <p className="muted small">{t('github.signInHint')}</p>
            <button
              type="button"
              className="link-btn signin-token-toggle"
              aria-expanded={showToken}
              aria-controls="token-sign-in"
              onClick={() => setShowToken((v) => !v)}
            >
              {t('github.tokenInstead')}
            </button>
            {showToken && (
              <SignInForm
                id="token-sign-in"
                className="stack"
                focus={nav.tokenForm === true}
                defaultSave={plain ? false : undefined}
                header={<p className="muted small">{t('github.tokenInsteadHint')}</p>}
              />
            )}
            {footer}
          </div>
        ) : (
          <SignInForm
            id="sign-in"
            className="card login-card"
            focus
            defaultSave={plain ? false : undefined}
            header={header}
            footer={() => footer}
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

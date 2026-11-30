import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { SiteFooter } from '../../components/SiteFooter'
import { useI18n } from '../../i18n'
import { useVault } from '../profiles/vaultStore'
import { useAuth } from './AuthContext'
import { Highlights, HowItWorks, LandingHero } from './Landing'
import { PublicHeader } from './PublicHeader'
import { VaultGateScreen } from './VaultGate'
import { useVaultGate } from './useVaultGate'
import { requestTourAfterSignIn } from '../help/tourStore'

/**
 * The logged-out start page: intro, highlights and how it works. Signing in has its own page
 * (`#/login`); with a vault, the unlock screen or the workspace picker is shown here instead.
 */
export function LoginPage() {
  const { t } = useI18n()
  const { state, login } = useAuth()
  const navigate = useNavigate()
  const reason = state.status === 'loggedOut' ? state.reason : undefined
  const { status: vaultStatus } = useVault()
  const gated = useVaultGate(false)
  const signInPlain = () => navigate('/login', { state: { plain: true } })

  const startDemo = () => void login({ mode: 'demo' }, false)
  const startDemoWithTour = () => {
    requestTourAfterSignIn()
    startDemo()
  }

  if (gated) {
    return (
      <div className="landing">
        <PublicHeader />
        <main className="ob-main">
          <VaultGateScreen reason={reason} onPlainSignIn={signInPlain} />
        </main>
        <SiteFooter />
      </div>
    )
  }

  // Messages about the last sign-in belong on the sign-in page.
  if (reason === 'sessionExpired' || reason === 'unreachable' || vaultStatus === 'unreadable') {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="landing">
      <PublicHeader signIn />

      <div className="landing-main landing-main-single">
        <LandingHero
          actions={
            <>
              <button type="button" className="btn btn-primary btn-lg" onClick={startDemo}>
                <Icon name="play" size={16} filled />
                {t('landing.demo')}
              </button>
              <button type="button" className="btn btn-lg" onClick={startDemoWithTour}>
                {t('help.demoTour')}
              </button>
              <Link to="/setup" className="btn btn-lg">
                <Icon name="settings" size={16} />
                {t('landing.setup')}
              </Link>
            </>
          }
          signIn={
            <p className="landing-signin">
              {t('landing.signInPrompt')} <Link to="/login">{t('landing.signIn')}</Link>
            </p>
          }
        />
      </div>

      <Highlights />
      <HowItWorks />
      <SiteFooter />
    </div>
  )
}

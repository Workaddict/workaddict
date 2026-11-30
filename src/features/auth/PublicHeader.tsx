import { Link } from 'react-router-dom'
import { Icon } from '../../components/Icon'
import { TipButton } from '../../components/InfoTip'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { ThemeToggle } from '../../components/ThemeToggle'
import { useI18n } from '../../i18n'
import { useOpenHelp } from '../help/HelpOverlayProvider'

/**
 * Header of the logged-out pages: start page, sign-in page, setup wizard and join flow. `signIn`
 * adds the "Sign in" button (start page).
 */
export function PublicHeader({ signIn = false }: { signIn?: boolean }) {
  const { t } = useI18n()
  const openHelp = useOpenHelp()
  return (
    <header className="row landing-top">
      <Link to="/" className="brand brand-link">
        <img src="./favicon.svg" width={28} height={28} alt="" />
        {t('common.appName')}
      </Link>
      <span className="spacer" />
      <LanguageSwitch />
      <TipButton className="btn btn-icon" onClick={openHelp} tip={t('help.title')}>
        <Icon name="help" size={18} />
      </TipButton>
      <ThemeToggle />
      {signIn && (
        <Link to="/login" className="btn btn-primary">
          {t('landing.signIn')}
        </Link>
      )}
    </header>
  )
}

import { useState } from 'react'
import { Icon } from '../../components/Icon'
import { TipButton } from '../../components/InfoTip'
import { githubAppEnabled } from '../../config/github'
import { useI18n } from '../../i18n'
import { parseRepo } from '../../storage'
import { useSessionData } from '../auth/AuthContext'
import { tokenKind } from '../auth/session'
import { useAccess, useWorkspace } from '../data/hooks'
import { useAppInstallLink } from '../onboarding/appInstall'

const DISMISSED_KEY = 'workaddict.githubAppNoticeDismissed'

function readDismissed(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(DISMISSED_KEY) ?? '[]') as unknown
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/**
 * Tells the owner of a workspace that still signs in with a personal token that the team can
 * sign in with GitHub once the Workaddict app is installed for the data repository. Hidden for
 * GitHub sign-ins, in builds without the app, and per repository once dismissed.
 */
export function GitHubAppNotice() {
  const { t } = useI18n()
  const { session } = useSessionData()
  const access = useAccess()
  const loaded = useWorkspace().data !== undefined
  const repo = session.mode === 'github' ? session.repo : ''
  const target = parseRepo(repo)
  const [dismissed, setDismissed] = useState(readDismissed)
  const installHref = useAppInstallLink(target?.owner)
  const key = repo.toLowerCase()

  if (
    !githubAppEnabled() ||
    session.mode !== 'github' ||
    tokenKind(session.token) === 'app' ||
    !target ||
    !loaded ||
    !access.owner ||
    dismissed.includes(key)
  ) {
    return null
  }

  const dismiss = () => {
    const next = [...dismissed, key]
    setDismissed(next)
    try {
      localStorage.setItem(DISMISSED_KEY, JSON.stringify(next))
    } catch {
      // storage unavailable: hidden for this page view only
    }
  }

  return (
    <div className="banner banner-info row github-app-notice" role="note">
      <span>
        <strong>{t('github.ownerNotice.title')}</strong>{' '}
        {t('github.ownerNotice.text', { repo, owner: target.owner })}
      </span>
      <span className="spacer" />
      <a className="btn btn-sm btn-primary" href={installHref} target="_blank" rel="noreferrer">
        <Icon name="github" size={14} />
        {t('github.ownerNotice.install')} ↗
      </a>
      <TipButton
        className="btn btn-icon btn-sm"
        onClick={dismiss}
        tip={t('github.ownerNotice.dismiss')}
      >
        <Icon name="x" size={14} />
      </TipButton>
    </div>
  )
}

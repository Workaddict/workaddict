import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { CopyText } from '../../components/CopyText'
import { Icon } from '../../components/Icon'
import { useI18n } from '../../i18n'
import { parseRepo, type ReachableRepo } from '../../storage'
import { useAppInstallLink } from '../onboarding/appInstall'
import { githubLinks, ownerPageLink } from '../onboarding/githubLinks'
import { appOwnerMessage } from '../onboarding/messages'
import { UnlockForm } from '../profiles/VaultForms'
import { useVault } from '../profiles/vaultStore'
import { useAuth } from './AuthContext'
import type { SignInFrom } from './signInAttempt'
import { addsWorkspace, savesProfile, tokenPathFor, useSignIn } from './useSignIn'

/**
 * After "Sign in with GitHub": the repositories the app token reaches, to pick the data repository
 * from instead of typing it (design D2). Picking runs the same checks as a token sign-in.
 */
export function RepoPicker({
  token,
  login,
  repos,
  from,
  preselect,
  header,
}: {
  token: string
  login: string
  /** Reachable repositories, already sorted; workspaces that exist are left out by the caller. */
  repos: ReachableRepo[]
  from: SignInFrom
  /** `owner/name` from an invite link or the setup wizard. */
  preselect?: string
  header?: ReactNode
}) {
  const { t } = useI18n()
  const { status, vault } = useVault()
  const signedIn = useAuth().state.status === 'ready'
  const adds = addsWorkspace(from, signedIn)
  const { submit, busy } = useSignIn()
  const listId = useId()

  const hinted = preselect
    ? repos.find((r) => r.full_name.toLowerCase() === preselect.toLowerCase())
    : undefined
  const [chosen, setChosen] = useState<string>(
    () => hinted?.full_name ?? (repos.length === 1 ? repos[0]!.full_name : ''),
  )
  const [save, setSave] = useState(status !== 'locked')
  const [step, setStep] = useState<'pick' | 'unlock'>('pick')
  const wantsSave = savesProfile({ save, from }, signedIn)
  const hint = preselect ? parseRepo(preselect) : null
  const installLink = useAppInstallLink(hint?.owner ?? login)

  const run = () => void submit({ token, repo: chosen, save: wantsSave, from })

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (!chosen || busy) return
    if (wantsSave && status === 'locked') return setStep('unlock')
    run()
  }

  const ownerMessage = (
    <CopyText
      text={appOwnerMessage(t, {
        owner: hint?.owner,
        repo: hint?.repo,
        memberLogin: login,
        link: hint
          ? ownerPageLink(hint.owner, hint.repo, { member: login, via: 'app' })
          : githubLinks.appInstall(),
      })}
      label={t('github.copyOwnerMessage')}
      multiline
    />
  )

  const links = (
    <div className="stack picker-links" style={{ gap: 4 }}>
      <a className="small" href={installLink} target="_blank" rel="noreferrer">
        {t('github.installOther')} ↗
      </a>
      <Link className="small" to={tokenPathFor(from, preselect)} state={{ tokenForm: true }}>
        {t('github.tokenInstead')}
      </Link>
    </div>
  )

  if (step === 'unlock') {
    return (
      <div className="card task-card stack">
        {header}
        <p>{t('profiles.unlockToSave')}</p>
        <UnlockForm
          onUnlock={async (password) => {
            if (!(await vault.unlock(password))) return false
            setStep('pick')
            run()
            return true
          }}
        >
          <button type="button" className="link-btn" onClick={() => setStep('pick')}>
            {t('profiles.back')}
          </button>
        </UnlockForm>
      </div>
    )
  }

  if (repos.length === 0) {
    return (
      <div className="card task-card stack" role="region" aria-labelledby={listId}>
        {header}
        <h2 id={listId}>{t(adds ? 'github.allAdded' : 'github.noneTitle')}</h2>
        {!adds && <p>{t('github.noneText')}</p>}
        <a className="btn btn-primary" href={installLink} target="_blank" rel="noreferrer">
          <Icon name="github" size={18} />
          {t('github.install')} ↗
        </a>
        {!adds && ownerMessage}
        <Link className="small" to={tokenPathFor(from, preselect)} state={{ tokenForm: true }}>
          {t('github.tokenInstead')}
        </Link>
      </div>
    )
  }

  return (
    <form className="card task-card stack" onSubmit={onSubmit}>
      {header}
      {preselect && !hinted && (
        <div className="banner banner-warning stack" style={{ gap: 8 }} role="note">
          <span>
            {t('github.hintMissing', { repo: preselect, owner: hint?.owner ?? preselect })}
          </span>
          {ownerMessage}
        </div>
      )}
      <fieldset className="choice-group repo-picker">
        <legend id={listId}>{t('github.pickerLabel')}</legend>
        {repos.map((r) => (
          <label key={r.full_name} className="choice">
            <input
              type="radio"
              name="repo"
              value={r.full_name}
              checked={chosen === r.full_name}
              onChange={() => setChosen(r.full_name)}
            />
            <span>{r.full_name}</span>
          </label>
        ))}
      </fieldset>

      {!adds && from !== 'profile' && (
        <label className="checkbox">
          <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
          <span>
            {t('login.staySignedIn')}
            <br />
            <span className="muted small">{t('login.staySignedInHint')}</span>
          </span>
        </label>
      )}

      <button className="btn btn-primary btn-lg" disabled={busy || !chosen}>
        {busy
          ? t('login.checking')
          : chosen
            ? t('github.open', { repo: chosen })
            : t('github.openNone')}
      </button>
      {links}
    </form>
  )
}

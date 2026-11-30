import { useEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { AI_SECTION_ID } from '../../ai/BrowserAiTools'
import { setBrowserAiTools, useBrowserAiTools } from '../../ai/setting'
import { CopyText } from '../../components/CopyText'
import { useToast } from '../../components/Toasts'
import { useI18n } from '../../i18n'
import { useSessionData } from '../auth/AuthContext'
import { useAccess, useSetMarkAiEntries, useWorkspace } from '../data/hooks'
import { useErrorToast } from '../data/useErrorText'
import { HelpButton } from '../help/Term'

/** Team setting for entries that AI assistants add through the MCP server. */
export function AiSection() {
  const { t } = useI18n()
  const { adapter } = useSessionData()
  const access = useAccess()
  const toast = useToast()
  const onError = useErrorToast()
  const workspace = useWorkspace().data
  const marking = workspace?.markAiEntries === true
  const canSet = access.can('setAiMarking') && !adapter.readOnly
  const set = useSetMarkAiEntries({ onError })
  const ref = useRef<HTMLElement>(null)
  const scrollTo = (useLocation().state as { scrollTo?: string } | null)?.scrollTo
  useEffect(() => {
    if (scrollTo === AI_SECTION_ID) ref.current?.scrollIntoView({ block: 'start' })
  }, [scrollTo])

  return (
    <section className="section" id={AI_SECTION_ID} ref={ref}>
      <div className="head-with-help">
        <h2>
          {t('ai.title')} <span className="chip chip-beta">{t('ai.beta')}</span>
        </h2>
        <HelpButton topic="connect-ai" />
      </div>
      <div className="card settings-list">
        <div className="settings-row">
          <div className="stack" style={{ gap: 2 }}>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={marking}
                disabled={!canSet || !workspace || set.isPending}
                onChange={(e) => {
                  const on = e.target.checked
                  set.mutate(on, {
                    onSuccess: () => toast.info(on ? t('ai.markOn') : t('ai.markOff')),
                  })
                }}
              />
              <span>{t('ai.mark')}</span>
            </label>
            <span className="muted small">
              {t('ai.markHint')} {!canSet && t('ai.leaderOnly')}
            </span>
          </div>
        </div>
        <BrowserAiRow />
        <div className="settings-row">
          <span className="muted small">{t('ai.connectHint')}</span>
          <Link to="/connect-ai" className="btn">
            {t('ai.connect')}
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Per-browser opt-in for the browser AI tools (beta), with a prompt to hand to Claude Code. */
function BrowserAiRow() {
  const { t } = useI18n()
  const toast = useToast()
  const on = useBrowserAiTools()
  const url = `${window.location.origin}${window.location.pathname}`
  return (
    <div className="settings-row">
      <div className="stack" style={{ gap: 6 }}>
        <div className="head-with-help">
          <label className="checkbox">
            <input
              type="checkbox"
              checked={on}
              onChange={(e) => {
                setBrowserAiTools(e.target.checked)
                toast.info(e.target.checked ? t('ai.browser.on') : t('ai.browser.off'))
              }}
            />
            <span>
              {t('ai.browser.toggle')} <span className="chip chip-beta">{t('ai.beta')}</span>
            </span>
          </label>
          <HelpButton topic="browser-ai" />
        </div>
        <span className="muted small">{t('ai.browser.hint')}</span>
        {on && (
          <CopyText text={t('ai.browser.prompt', { url })} label={t('ai.browser.copyPrompt')} />
        )}
      </div>
    </div>
  )
}

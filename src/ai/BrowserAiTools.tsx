import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useToast } from '../components/Toasts'
import { aiClientLabel } from '../domain/aiClient'
import { useSessionData } from '../features/auth/AuthContext'
import { keys, useAccess } from '../features/data/hooks'
import { recordTimerStart, timerDeviceKey } from '../features/tracker/stopOnClose'
import { useI18n } from '../i18n'
import { RepoAdapter } from '../storage/repoAdapter'
import { getZone } from '../timeZone'
import type { ToolWrite } from './dispatch'
import type { Session } from './session'
import { useBrowserAiTools } from './setting'

/**
 * Browser AI tools (beta): while the setting is on and a session is open, offers the tools on
 * `window.workaddict` and, where the browser has it, through WebMCP. Removed on sign-out, profile
 * switch or when the setting is turned off.
 */
export function BrowserAiTools() {
  const on = useBrowserAiTools()
  const { adapter, user, session } = useSessionData()
  const access = useAccess()
  const qc = useQueryClient()
  const toast = useToast()
  const { t } = useI18n()

  const onWrite = (w: ToolWrite) => {
    void qc.invalidateQueries({ queryKey: keys.entries })
    void qc.invalidateQueries({ queryKey: keys.timers })
    const client = aiClientLabel(w.client) ?? w.client
    const r = w.result as {
      saved?: unknown[] | object | null
      conflicts?: unknown[]
      timer?: { id: string }
    } | null
    if (w.tool === 'add_entries') {
      const count = Array.isArray(r?.saved) ? r.saved.length : 0
      if (count) toast.info(t('ai.browser.added', { client, count }))
      else if (r?.conflicts?.length) toast.info(t('ai.browser.overlap', { client }))
    } else if (w.tool === 'start_timer' && r?.timer) {
      // Started in this tab, so this device's "stop on close" applies as for the timer button.
      recordTimerStart(timerDeviceKey(session), r.timer.id)
      toast.info(t('ai.browser.started', { client }))
    } else if (w.tool === 'stop_timer' && r?.saved) {
      toast.info(t('ai.browser.stopped', { client }))
    }
  }

  // Tool calls read the session as it is at call time (the role can change while open).
  const current = useRef({ adapter, user, access, onWrite })
  useLayoutEffect(() => {
    current.current = { adapter, user, access, onWrite }
  })

  useEffect(() => {
    if (!on || !(adapter instanceof RepoAdapter)) return
    let cancelled = false
    let cleanup = () => {}
    void import('./runtime').then((m) => {
      if (cancelled) return
      const d = m.createDispatcher({
        session: (): Session => {
          const c = current.current
          return {
            adapter: c.adapter as RepoAdapter,
            me: c.user,
            access: { login: c.access.login, role: c.access.role, owner: c.access.owner },
            zone: async () => getZone(),
          }
        },
        onWrite: (w) => current.current.onWrite(w),
      })
      const removeApi = m.installPageApi(window, d)
      const unregister = m.registerWebMcpTools(d)
      cleanup = () => {
        removeApi()
        unregister()
      }
    })
    return () => {
      cancelled = true
      cleanup()
    }
  }, [on, adapter])

  if (!on) return null
  return <p className="visually-hidden">{t('ai.browser.note')}</p>
}

/** Settings section of the AI options; the header chip links to it. */
export const AI_SECTION_ID = 'ai'

/** "Beta: AI tools on" in the header while the browser AI tools are enabled. */
export function BrowserAiChip() {
  const on = useBrowserAiTools()
  const { t } = useI18n()
  if (!on) return null
  return (
    <Link
      to="/settings"
      state={{ scrollTo: AI_SECTION_ID }}
      className="chip chip-beta header-ai-chip"
      title={t('ai.browser.chipTip')}
    >
      {t('ai.browser.chip')}
    </Link>
  )
}

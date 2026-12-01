import { addMonths, endOfMonth, startOfMonth } from '../../domain/zoned'
import { useEffect, useMemo, useRef, useState } from 'react'
import { EmptyState, Spinner } from '../../components/bits'
import { useI18n } from '../../i18n'
import { useSessionData } from '../auth/AuthContext'
import { useAccess, useEntries, useMembers } from '../data/hooks'
import { EntryList } from './EntryList'
import { TeamNow } from './TeamNow'
import { TimerBar } from './TimerBar'
import { usePref } from '../../prefs'
import { UtcZoneNotice } from './UtcZoneNotice'
import { GitHubAppNotice } from './GitHubAppNotice'
import { FirstSteps } from '../help/FirstSteps'

/** Consecutive months without new entries after which "load older" gives up. */
const MAX_EMPTY_MONTHS = 12

export function TrackerPage() {
  const { t } = useI18n()
  const { user } = useSessionData()
  const access = useAccess()
  const [who, setWho] = usePref('entryFilter')
  // A single other member whose entries a team leader looks at; not remembered across visits.
  const [member, setMember] = useState<string | null>(null)
  const canFilterMember = access.can('filterByMember')
  const shownMember = canFilterMember ? member : null
  const [months, setMonths] = useState(1)

  const range = useMemo(() => {
    const now = new Date()
    return {
      from: startOfMonth(addMonths(now, 1 - months)),
      to: endOfMonth(addMonths(now, 1)),
    }
  }, [months])
  const query = useEntries(range)
  const all = query.data
  const entries = useMemo(
    () =>
      (all ?? []).filter((e) =>
        shownMember !== null
          ? e.login === shownMember
          : who === 'everyone' || e.login === user.login,
      ),
    [all, who, shownMember, user.login],
  )
  const members = useMembers({ enabled: canFilterMember })
  // Current members plus anyone with loaded entries (e.g. former members), without the viewer.
  const memberLogins = useMemo(() => {
    const logins = new Set((members.data ?? []).map((m) => m.login))
    for (const e of all ?? []) logins.add(e.login)
    if (shownMember !== null) logins.add(shownMember)
    logins.delete(user.login)
    return [...logins].sort((a, b) => a.localeCompare(b))
  }, [members.data, all, shownMember, user.login])

  // Auto-load older months when the end of the list scrolls into view. One load keeps stepping
  // back past empty months until new visible entries appear, so a single click always shows
  // something; after MAX_EMPTY_MONTHS empty months in a row, auto-loading stops.
  const sentinel = useRef<HTMLDivElement>(null)
  const pendingLoad = useRef<{ count: number; emptyMonths: number } | null>(null)
  const [exhausted, setExhausted] = useState(false)
  const loadOlder = () => {
    pendingLoad.current = { count: entries.length, emptyMonths: 0 }
    setMonths((m) => m + 1)
  }
  useEffect(() => {
    const pending = pendingLoad.current
    if (query.isFetching || !all || pending === null) return
    if (entries.length > pending.count) {
      pendingLoad.current = null
      setExhausted(false)
    } else if (pending.emptyMonths + 1 >= MAX_EMPTY_MONTHS) {
      pendingLoad.current = null
      setExhausted(true)
    } else {
      pending.emptyMonths += 1
      setMonths((m) => m + 1)
    }
  }, [all, entries.length, query.isFetching])
  const showWho = (next: 'me' | 'everyone') => {
    setWho(next)
    setMember(null)
    setExhausted(false)
  }
  const pickMember = (login: string) => {
    setMember(login === '' ? null : login)
    setExhausted(false)
  }

  const loadOlderRef = useRef(loadOlder)
  useEffect(() => {
    loadOlderRef.current = loadOlder
  })
  useEffect(() => {
    const el = sentinel.current
    if (!el || exhausted || query.isFetching) return
    const obs = new IntersectionObserver((items) => {
      if (items.some((i) => i.isIntersecting)) loadOlderRef.current()
    })
    obs.observe(el)
    return () => obs.disconnect()
  }, [exhausted, query.isFetching])

  return (
    <>
      <UtcZoneNotice />
      <GitHubAppNotice />
      {!query.isPending && (
        <FirstSteps hasOwnEntry={(all ?? []).some((e) => e.login === user.login)} />
      )}
      <TimerBar />
      {access.can('viewLiveActivity') && <TeamNow />}

      <div className="page-head">
        <h1>{t('nav.tracker')}</h1>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }} data-tour="filter">
          <div className="segmented" role="group">
            <button
              aria-pressed={shownMember === null && who === 'me'}
              onClick={() => showWho('me')}
            >
              {t('entries.me')}
            </button>
            <button
              aria-pressed={shownMember === null && who === 'everyone'}
              onClick={() => showWho('everyone')}
            >
              {t('entries.everyone')}
            </button>
          </div>
          {canFilterMember && (
            <select
              className="select"
              aria-label={t('entries.memberFilter')}
              value={shownMember ?? ''}
              onChange={(e) => pickMember(e.target.value)}
            >
              <option value="">{t('entries.chooseMember')}</option>
              {memberLogins.map((login) => (
                <option key={login} value={login}>
                  {login}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {query.isPending ? (
        <Spinner label={t('common.loading')} />
      ) : (
        <>
          {entries.length === 0 && !query.isFetching ? (
            <div className="card" data-tour="entries">
              {shownMember !== null ? (
                <EmptyState title={t('entries.memberEmpty', { login: shownMember })} />
              ) : (
                <EmptyState
                  title={t('entries.empty')}
                  hint={t('entries.emptyHint')}
                  action={{
                    label: t('entries.emptyAction'),
                    onClick: () => document.querySelector<HTMLInputElement>('.desc-input')?.focus(),
                  }}
                />
              )}
            </div>
          ) : (
            <EntryList entries={entries} showMember={shownMember === null && who === 'everyone'} />
          )}
          <div ref={sentinel} className="center" style={{ padding: 8 }}>
            {query.isFetching ? (
              <span className="muted small">{t('entries.loadingOlder')}</span>
            ) : (
              <button className="btn btn-ghost" onClick={loadOlder}>
                {t('entries.loadOlder')}
              </button>
            )}
          </div>
        </>
      )}
    </>
  )
}

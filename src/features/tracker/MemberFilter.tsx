import { useState } from 'react'
import { Avatar } from '../../components/bits'
import { Icon } from '../../components/Icon'
import { moveFocus } from '../../components/moveFocus'
import { Popover } from '../../components/Popover'
import { useI18n } from '../../i18n'
import { useLookups } from '../data/hooks'

/** From this many members on, the list gets a search field. */
const SEARCH_FROM = 8

/** Last segment of the "Me / Everyone" switch: shows the entries of one chosen member. */
export function MemberFilter({
  logins,
  value,
  onChange,
}: {
  logins: string[]
  value: string | null
  onChange: (login: string) => void
}) {
  const { t } = useI18n()
  const { member } = useLookups()
  const [q, setQ] = useState('')
  const searchable = logins.length >= SEARCH_FROM
  const needle = q.trim().toLowerCase()
  const visible = searchable ? logins.filter((l) => l.toLowerCase().includes(needle)) : logins
  const label = t('entries.memberFilter')

  return (
    <Popover
      label={value === null ? label : `${label}: ${value}`}
      buttonClassName={`segment-member${value === null ? '' : ' is-active'}`}
      popClassName="member-filter"
      align="end"
      restoreFocus
      onClose={() => setQ('')}
      button={
        <>
          {value === null ? <Icon name="users" size={15} /> : <Avatar member={member(value)} />}
          <span className="segment-name">{value ?? t('entries.chooseMember')}</span>
          <Icon name="chevron" size={14} />
        </>
      }
    >
      {(close) => {
        const pick = (login: string) => {
          onChange(login)
          close()
        }
        return (
          <>
            {searchable && (
              <input
                className="input"
                autoFocus
                aria-label={t('common.search')}
                placeholder={t('common.search')}
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && visible[0]) pick(visible[0])
                }}
              />
            )}
            <div className="picker-list" role="listbox" aria-label={label} onKeyDown={moveFocus}>
              {visible.map((login, i) => (
                <button
                  key={login}
                  type="button"
                  role="option"
                  aria-selected={login === value}
                  className="picker-option"
                  autoFocus={!searchable && (value === null ? i === 0 : login === value)}
                  onClick={() => pick(login)}
                >
                  <Avatar member={member(login)} />
                  <span className="segment-name">{login}</span>
                  {login === value && <Icon name="check" size={16} />}
                </button>
              ))}
            </div>
          </>
        )
      }}
    </Popover>
  )
}

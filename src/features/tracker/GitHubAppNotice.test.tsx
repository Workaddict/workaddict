import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'
import { createMemoryAdapter, MemoryFileStore } from '../../storage'
import { enableGitHubApp } from '../../test/githubApp'
import { renderWithSession } from '../../test/renderWithSession'
import type { Session } from '../auth/session'
import { GitHubAppNotice } from './GitHubAppNotice'

const alice = { login: 'alice', avatarUrl: null }
const bob = { login: 'bob', avatarUrl: null }
const team = () => ({
  store: new MemoryFileStore(),
  collaborators: [alice, bob],
  admins: ['alice'],
})
const tokenSession = (token: string): Session => ({
  mode: 'github',
  token,
  repo: 'acme/time-data',
  branch: 'main',
})

function render(user: typeof alice, token = 'github_pat_x') {
  return renderWithSession(
    <>
      <GitHubAppNotice />
      <p>ready</p>
    </>,
    createMemoryAdapter(user, team()),
    undefined,
    tokenSession(token),
  )
}

beforeEach(() => {
  enableGitHubApp()
  // GitHub's public account lookup for the installation link: no id, plain link.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('{}', { status: 404 })),
  )
})

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('GitHubAppNotice', () => {
  it('asks an owner with a personal token to install the app for the repository', async () => {
    await render(alice)
    expect(await screen.findByText('New: your team can sign in with GitHub.')).toBeVisible()
    expect(screen.getByText(/Install the Workaddict app once for acme\/time-data/)).toBeVisible()
    expect(screen.getByRole('link', { name: /Install the app/ })).toHaveAttribute(
      'href',
      'https://github.com/apps/workaddict/installations/new',
    )
  })

  it('is not shown to members, GitHub sign-ins or builds without the app', async () => {
    await render(bob)
    await screen.findByText('ready')
    expect(screen.queryByText(/your team can sign in with GitHub/)).toBeNull()
  })

  it('is not shown when the owner already signs in with GitHub', async () => {
    await render(alice, 'ghu_alice')
    await screen.findByText('ready')
    expect(screen.queryByText(/your team can sign in with GitHub/)).toBeNull()
  })

  it('stays hidden for this repository once dismissed', async () => {
    await render(alice)
    fireEvent.click(await screen.findByRole('button', { name: 'Hide this notice' }))
    expect(screen.queryByText(/your team can sign in with GitHub/)).toBeNull()
    expect(JSON.parse(localStorage.getItem('workaddict.githubAppNoticeDismissed')!)).toEqual([
      'acme/time-data',
    ])
  })
})

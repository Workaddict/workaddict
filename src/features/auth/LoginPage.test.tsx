import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { setLanguage } from '../../i18n'
import { AuthContext, type AuthState } from './AuthContext'
import { LoginPage } from './LoginPage'
import { SignInPage } from './SignInPage'
import { fakeAuth } from '../../test/fakeAuth'
import { enableGitHubApp } from '../../test/githubApp'

function renderAt(path = '/', state: AuthState = { status: 'loggedOut' }) {
  const login = vi.fn(async () => {})
  const auth = fakeAuth(state, { login })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="login" element={<SignInPage />} />
            <Route path="*" element={<LoginPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { login }
}

const renderLanding = () => renderAt('/')

describe('landing page', () => {
  it('says the app is free and open source', () => {
    renderLanding()
    expect(
      screen.getByRole('heading', { level: 1, name: 'Free time tracking. Your data stays yours.' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/No paid plans/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Read the code on GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/Workaddict/workaddict',
    )
  })

  it('starts the demo from the intro', () => {
    const { login } = renderLanding()
    fireEvent.click(screen.getByRole('button', { name: 'Try the demo' }))
    expect(login).toHaveBeenCalledWith({ mode: 'demo' }, false)
  })

  it('offers the demo only in the intro and has no sign-in form', () => {
    renderLanding()
    expect(screen.getAllByRole('button', { name: /demo/i }).map((b) => b.textContent)).toEqual([
      'Try the demo',
      'Demo with tour',
    ])
    expect(screen.queryByRole('textbox')).toBeNull()
    expect(screen.queryByLabelText('GitHub token')).toBeNull()
  })

  it('links the sign-in page from the header and the intro', () => {
    renderLanding()
    const links = screen.getAllByRole('link', { name: 'Sign in' })
    expect(links).toHaveLength(2)
    for (const link of links) expect(link).toHaveAttribute('href', '/login')
    expect(within(screen.getByRole('banner')).getByRole('link', { name: 'Sign in' })).toBeVisible()
  })

  it('moves to the sign-in page from the how-it-works steps and focuses the first field', () => {
    renderLanding()
    fireEvent.click(screen.getByRole('link', { name: 'Go to sign-in' }))
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByPlaceholderText('owner/name')).toHaveFocus()
  })

  it('lists the benefit highlights and setup steps', () => {
    renderLanding()
    const highlights = screen.getByRole('region', { name: 'Everything a small team needs' })
    expect(within(highlights).getAllByRole('listitem')).toHaveLength(7)
    expect(within(highlights).getByText('Switch from Clockify')).toBeInTheDocument()
    expect(within(highlights).getByText(/PDF, Excel, OpenDocument or CSV/)).toBeInTheDocument()
    const steps = screen.getByRole('region', { name: 'How it works' })
    expect(within(steps).getAllByRole('listitem')).toHaveLength(3)
    expect(within(steps).getByText('Create a token')).toBeInTheDocument()
  })

  it('explains the GitHub sign-in in the steps when the build has the GitHub App', () => {
    enableGitHubApp()
    renderLanding()
    const steps = screen.getByRole('region', { name: 'How it works' })
    expect(within(steps).getByText('Install the Workaddict app')).toBeInTheDocument()
    expect(within(steps).queryByText('Create a token')).toBeNull()
  })

  it('links the token help page from the steps', () => {
    renderLanding()
    const link = screen.getByRole('link', { name: 'Show me how' })
    expect(link).toHaveAttribute('href', '/help/token')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noreferrer')
  })

  it('sends messages about the last sign-in to the sign-in page', () => {
    renderAt('/', { status: 'loggedOut', reason: 'sessionExpired' })
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByText(/session has expired/)).toBeInTheDocument()
  })

  it('credits the author and links the project in the footer', () => {
    renderLanding()
    const footer = screen.getByRole('contentinfo')
    expect(footer).toHaveTextContent('Made by Benedikt Lehner')
    const expected: [string, string][] = [
      ['Benedikt Lehner', 'https://github.com/BenediktLehner'],
      ['Source code', 'https://github.com/Workaddict/workaddict'],
      ['Report an issue', 'https://github.com/Workaddict/workaddict/issues'],
      ['Security', 'https://github.com/Workaddict/workaddict/blob/main/SECURITY.md'],
      ['AGPL-3.0', 'https://github.com/Workaddict/workaddict/blob/main/LICENSE'],
    ]
    for (const [name, href] of expected) {
      const link = within(footer).getByRole('link', { name })
      expect(link).toHaveAttribute('href', href)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noreferrer')
    }
  })

  it('links the search pages in the UI language, in the same tab', () => {
    renderLanding()
    const footer = screen.getByRole('contentinfo')
    const alternative = within(footer).getByRole('link', { name: 'Clockify alternative' })
    expect(alternative).toHaveAttribute('href', './clockify-alternative/')
    expect(alternative).not.toHaveAttribute('target')
    expect(within(footer).getByRole('link', { name: 'Import from Clockify' })).toHaveAttribute(
      'href',
      './import-from-clockify/',
    )
    const highlights = screen.getByRole('region', { name: 'Everything a small team needs' })
    expect(within(highlights).getByRole('link', { name: 'Read the import guide' })).toHaveAttribute(
      'href',
      './import-from-clockify/',
    )
  })

  it('links the German search pages when German is selected', () => {
    act(() => setLanguage('de'))
    try {
      renderLanding()
      const footer = screen.getByRole('contentinfo')
      expect(within(footer).getByRole('link', { name: 'Clockify-Alternative' })).toHaveAttribute(
        'href',
        './de/clockify-alternative/',
      )
      expect(screen.getByRole('link', { name: 'Zur Import-Anleitung' })).toHaveAttribute(
        'href',
        './de/import-from-clockify/',
      )
      expect(
        screen.getByRole('heading', {
          level: 1,
          name: 'Kostenlose Zeiterfassung. Deine Daten bleiben bei dir.',
        }),
      ).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Kostenlos einrichten' })).toBeInTheDocument()
      expect(
        within(screen.getByRole('banner')).getByRole('link', { name: 'Anmelden' }),
      ).toBeInTheDocument()
    } finally {
      act(() => setLanguage('en'))
    }
  })
})

describe('sign-in page', () => {
  it('shows only the sign-in card, in order', () => {
    renderAt('/login')
    expect(screen.queryByText(/Free time tracking/)).toBeNull()
    const card = screen.getByRole('heading', { level: 1, name: 'Sign in' }).closest('form')!
    const order = [
      screen.getByRole('heading', { level: 1, name: 'Sign in' }),
      screen.getByLabelText('Data repository'),
      screen.getByLabelText('GitHub token'),
      screen.getByLabelText(/Stay signed in on this device/),
      screen.getByRole('button', { name: 'Sign in' }),
      screen.getByRole('link', { name: 'Start the setup' }),
      screen.getByRole('button', { name: 'Import workspaces' }),
    ]
    for (const el of order) expect(card).toContainElement(el)
    for (let i = 1; i < order.length; i++) {
      expect(
        order[i - 1]!.compareDocumentPosition(order[i]!) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
    expect(screen.getByRole('link', { name: '← Back to start page' })).toHaveAttribute('href', '/')
    expect(screen.queryByRole('group')).toBeNull()
  })

  it('shows the session-expired banner in the card', () => {
    renderAt('/login', { status: 'loggedOut', reason: 'sessionExpired' })
    const card = screen.getByRole('heading', { level: 1, name: 'Sign in' }).closest('form')!
    expect(within(card).getByText(/session has expired/)).toBeInTheDocument()
  })

  it('shows the offline banner with a retry in the card', () => {
    renderAt('/login', { status: 'loggedOut', reason: 'unreachable' })
    const card = screen.getByRole('heading', { level: 1, name: 'Sign in' }).closest('form')!
    expect(within(card).getByText(/Cannot reach GitHub/)).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('keeps the fields editable while checking', () => {
    renderAt('/login')
    fireEvent.change(screen.getByLabelText('Data repository'), {
      target: { value: 'acme/time-data' },
    })
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: 'github_pat_x' } })
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    try {
      fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
      expect(screen.getByRole('button', { name: 'Checking…' })).toBeDisabled()
      expect(screen.getByLabelText('Data repository')).not.toHaveAttribute('readonly')
      expect(screen.getByLabelText('GitHub token')).not.toHaveAttribute('readonly')
      expect(screen.queryByLabelText(/password/i)).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

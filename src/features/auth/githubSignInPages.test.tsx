import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import '../../i18n'
import { enableGitHubApp } from '../../test/githubApp'
import { fakeAuth } from '../../test/fakeAuth'
import { AddProjectPage } from '../profiles/ProfilePages'
import { emptyVault, saveProfile } from '../profiles/vault'
import { getVault } from '../profiles/vaultStore'
import { ApprovePage } from '../onboarding/ApprovePage'
import { JoinPage } from '../onboarding/JoinPage'
import { forgetLookups } from '../onboarding/publicGitHub'
import { SetupPage } from '../onboarding/SetupPage'
import { AuthContext, type AuthContextValue, type AuthState } from './AuthContext'
import { FixPage } from './FixPage'
import { GitHubSignInPage } from './GitHubSignInPage'
import { prepareGitHubSignIn, takeGitHubCallback, type GitHubSignInContext } from './githubSignIn'
import { signInAttempt } from './signInAttempt'
import { SignInPage } from './SignInPage'

interface Repo {
  full_name: string
  push?: boolean
}

/**
 * GitHub, the login helper and GitHub's public API for one app user (`alice`, token `ghu_alice`)
 * whose token reaches `repos`. Anything else answers 404.
 */
function stubNetwork(repos: Repo[], opts: { ids?: Record<string, number> } = {}) {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  const calls: string[] = []
  const fetchFn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input))
    calls.push(`${init?.method ?? 'GET'} ${url.origin}${url.pathname}`)
    if (url.origin === 'https://workaddict-login.b-lehner1.workers.dev') return json({ access_token: 'ghu_alice' })
    const path = decodeURIComponent(url.pathname)
    const auth = new Headers(init?.headers).get('Authorization')
    if (path.startsWith('/users/')) {
      const name = path.slice('/users/'.length)
      const id = opts.ids?.[name]
      return id
        ? json({ login: name, id, type: name === 'alice' ? 'User' : 'Organization' })
        : json({ message: 'Not Found' }, 404)
    }
    if (auth !== 'Bearer ghu_alice') return json({ message: 'Bad credentials' }, 401)
    if (path === '/user') return json({ login: 'alice', avatar_url: 'https://avatars/alice' })
    if (path === '/user/installations') {
      const owners = [...new Set(repos.map((r) => r.full_name.split('/')[0]!))]
      return json({
        total_count: owners.length,
        installations: owners.map((_, i) => ({ id: i + 1 })),
      })
    }
    const inst = /^\/user\/installations\/(\d+)\/repositories$/.exec(path)
    if (inst) {
      const owners = [...new Set(repos.map((r) => r.full_name.split('/')[0]!))]
      const owner = owners[Number(inst[1]) - 1]
      const list = repos.filter((r) => r.full_name.startsWith(`${owner}/`))
      return json({
        total_count: list.length,
        repositories: list.map((r) => ({
          full_name: r.full_name,
          owner: { login: owner, type: 'Organization' },
          default_branch: 'main',
          private: true,
        })),
      })
    }
    const repo = repos.find((r) => `/repos/${r.full_name}` === path)
    if (repo) {
      return json({
        full_name: repo.full_name,
        owner: { login: repo.full_name.split('/')[0], type: 'Organization' },
        default_branch: 'main',
        private: true,
        permissions: { push: repo.push ?? true, pull: true, admin: false },
      })
    }
    return json({ message: 'Not Found' }, 404)
  })
  vi.stubGlobal('fetch', fetchFn)
  return { fetchFn, calls }
}

function mockClipboard() {
  const writeText = vi.fn<(text: string) => Promise<void>>(async () => {})
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  return writeText
}

function renderAt(path: string, state: AuthState = { status: 'loggedOut' }) {
  const login = vi.fn<AuthContextValue['login']>(async () => {})
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthContext.Provider value={fakeAuth(state, { login })}>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="login" element={<SignInPage />} />
            <Route path="github" element={<GitHubSignInPage />} />
            <Route path="fix" element={<FixPage />} />
            <Route path="approve" element={<ApprovePage />} />
            <Route path="add-project" element={<AddProjectPage />} />
            <Route path="join" element={<JoinPage />} />
            <Route path="setup" element={<SetupPage />} />
            <Route path="/" element={<p>tracker</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { login }
}

/** A return from GitHub in this tab, as `main.tsx` would take it from the address. */
async function returnFromGitHub(context: GitHubSignInContext) {
  const url = new URL(await prepareGitHubSignIn(context, 'http://localhost:3000/'))
  window.history.replaceState(null, '', `/?code=c0de&state=${url.searchParams.get('state')}`)
  takeGitHubCallback()
}

beforeEach(() => {
  enableGitHubApp()
  sessionStorage.clear()
})

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  vi.unstubAllGlobals()
  localStorage.clear()
  signInAttempt.clear()
  forgetLookups()
  window.history.replaceState(null, '', '/')
})

describe('sign-in page', () => {
  it('offers "Sign in with GitHub" first and the token form behind a link', () => {
    renderAt('/login')
    const card = document.getElementById('sign-in')!
    const buttons = within(card).getAllByRole('button')
    expect(buttons[0]).toHaveTextContent('Sign in with GitHub')
    expect(screen.queryByLabelText('GitHub token')).toBeNull()

    const toggle = screen.getByRole('button', { name: 'Sign in with a token instead' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByLabelText('GitHub token')).toBeInTheDocument()
    expect(screen.getByLabelText('Data repository')).toBeInTheDocument()
  })

  it('shows only the token form in a build without the GitHub App', async () => {
    const { githubApp } = await import('../../config/github')
    githubApp.clientId = ''
    renderAt('/login')
    expect(screen.queryByRole('button', { name: 'Sign in with GitHub' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sign in with a token instead' })).toBeNull()
    expect(screen.getByLabelText('GitHub token')).toBeInTheDocument()
  })

  it('opens the token form when another page asks for it', () => {
    render(
      <AuthContext.Provider value={fakeAuth({ status: 'loggedOut' })}>
        <MemoryRouter initialEntries={[{ pathname: '/login', state: { tokenForm: true } }]}>
          <Routes>
            <Route path="login" element={<SignInPage />} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>,
    )
    expect(screen.getByLabelText('GitHub token')).toBeInTheDocument()
  })

  it('says that nothing was connected after a cancel on GitHub', async () => {
    stubNetwork([])
    window.history.replaceState(null, '', '/?error=access_denied&state=x')
    takeGitHubCallback()
    renderAt('/github')
    expect(await screen.findByText('You cancelled on GitHub. Nothing was connected.')).toBeVisible()
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument()
  })

  it('shows loginFailed without contacting the helper when the state does not match', async () => {
    const { calls } = stubNetwork([])
    await prepareGitHubSignIn({ from: 'start' }, 'http://localhost:3000/')
    window.history.replaceState(null, '', '/?code=c0de&state=forged')
    takeGitHubCallback()
    renderAt('/github')
    expect(
      await screen.findByRole('heading', { name: 'Signing in with GitHub did not work.' }),
    ).toBeInTheDocument()
    expect(calls.filter((c) => c.includes('workaddict-login.b-lehner1.workers.dev'))).toEqual([])
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in with a token instead' })).toHaveAttribute(
      'href',
      '/login',
    )
  })
})

describe('repository picker', () => {
  it('lists every reachable repository and opens the chosen one', async () => {
    stubNetwork([{ full_name: 'globex/hours' }, { full_name: 'acme/time-data' }])
    await returnFromGitHub({ from: 'start' })
    const { login } = renderAt('/github')
    const group = await screen.findByRole('group', { name: 'Data repository' })
    const options = within(group).getAllByRole('radio')
    expect(options.map((o) => (o as HTMLInputElement).value)).toEqual([
      'acme/time-data',
      'globex/hours',
    ])
    expect(options.every((o) => !(o as HTMLInputElement).checked)).toBe(true)
    expect(screen.getByText(/Signed in to GitHub as alice/)).toBeInTheDocument()
    expect(sessionStorage.getItem('workaddict.oauth')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'globex/hours' }))
    fireEvent.click(screen.getByRole('button', { name: 'Open globex/hours' }))
    await waitFor(() => expect(login).toHaveBeenCalled())
    expect(login.mock.calls[0]![0]).toMatchObject({
      mode: 'github',
      token: 'ghu_alice',
      repo: 'globex/hours',
    })
    expect(login.mock.calls[0]![1]).toMatchObject({ login: 'alice' })
    expect(await screen.findByText('tracker')).toBeInTheDocument()
  })

  it('preselects a single repository', async () => {
    stubNetwork([{ full_name: 'acme/time-data' }])
    await returnFromGitHub({ from: 'start' })
    renderAt('/github')
    expect(await screen.findByRole('radio', { name: 'acme/time-data' })).toBeChecked()
    expect(screen.getByRole('button', { name: 'Open acme/time-data' })).toBeEnabled()
  })

  it('preselects the repository from an invite link', async () => {
    stubNetwork([{ full_name: 'acme/time-data' }, { full_name: 'globex/hours' }])
    await returnFromGitHub({ from: 'join', repoHint: 'globex/hours' })
    renderAt('/github')
    expect(await screen.findByRole('radio', { name: 'globex/hours' })).toBeChecked()
  })

  it('explains a missing installation when nothing is reachable', async () => {
    const writeText = mockClipboard()
    stubNetwork([], { ids: { alice: 7 } })
    await returnFromGitHub({ from: 'start' })
    renderAt('/github')
    expect(
      await screen.findByRole('heading', {
        name: 'The Workaddict app is not installed for any repository you can access',
      }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Install the Workaddict app/ })).toHaveAttribute(
        'href',
        'https://github.com/apps/workaddict/installations/new/permissions?target_id=7',
      ),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Copy message for the owner' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0]![0]).toContain('Please install the Workaddict GitHub App')
    expect(writeText.mock.calls[0]![0]).toContain('My GitHub username: alice')
  })

  it('sends a read-only repository to the fix page', async () => {
    stubNetwork([{ full_name: 'acme/time-data', push: false }])
    await returnFromGitHub({ from: 'start' })
    renderAt('/github')
    fireEvent.click(await screen.findByRole('button', { name: 'Open acme/time-data' }))
    expect(
      await screen.findByRole('heading', {
        name: 'You can read the repository acme/time-data, but not write to it.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Ask an owner for Write access/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Choose another repository' })).toHaveAttribute(
      'href',
      '/github',
    )
  })
})

describe('adding a workspace with the GitHub sign-in', () => {
  it('lists the repositories that are not yet workspaces and adds one', async () => {
    stubNetwork([{ full_name: 'acme/time-data' }, { full_name: 'globex/hours' }])
    const [data] = saveProfile(
      emptyVault(),
      { repo: 'acme/time-data', branch: 'main' },
      { token: 'ghu_alice', owner: 'alice', login: 'alice', kind: 'app' },
    )
    await act(() => getVault().create(data))
    const ready = {
      status: 'ready',
      session: { mode: 'github', token: 'ghu_alice', repo: 'acme/time-data', branch: 'main' },
      adapter: {},
      user: { login: 'alice', avatarUrl: '' },
      profileId: data.profiles[0]!.id,
    } as unknown as AuthState
    const { login } = renderAt('/add-project', ready)

    const option = await screen.findByRole('radio', { name: 'globex/hours' })
    expect(screen.queryByRole('radio', { name: 'acme/time-data' })).toBeNull()
    expect(option).toBeChecked()
    expect(screen.queryByRole('checkbox', { name: /Stay signed in/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open globex/hours' }))
    await waitFor(() => expect(login).toHaveBeenCalled())
    expect(login.mock.calls[0]![0]).toMatchObject({ token: 'ghu_alice', repo: 'globex/hours' })
    expect(login.mock.calls[0]![1]).toMatchObject({ login: 'alice' })
  })
})

describe('fix page for GitHub sign-ins', () => {
  function failedAttempt(repo: string, error: 'appNotInstalled' | 'invalidToken', from = 'start') {
    signInAttempt.set({
      token: 'ghu_alice',
      repo,
      save: true,
      from: from as 'start',
      failure: { ok: false, error, user: { login: 'alice', avatarUrl: '' } },
    })
  }

  it('asks an owner to install the app for an organization repository', async () => {
    const writeText = mockClipboard()
    stubNetwork([])
    failedAttempt('acme/time-data', 'appNotInstalled')
    renderAt('/fix?e=appNotInstalled&repo=acme/time-data&from=start')
    expect(
      screen.getByRole('heading', {
        name: 'The Workaddict app cannot see the repository acme/time-data.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText(/An owner of acme has to install the Workaddict app/)).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Copy message for your owner' }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0]![0]).toContain(
      '#/approve?org=acme&repo=time-data&member=alice&via=app',
    )
  })

  it('offers to install the app on the user’s own account', async () => {
    stubNetwork([], { ids: { alice: 7 } })
    failedAttempt('alice/time-data', 'appNotInstalled')
    renderAt('/fix?e=appNotInstalled&repo=alice/time-data&from=start')
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Install the Workaddict app/ })).toHaveAttribute(
        'href',
        'https://github.com/apps/workaddict/installations/new/permissions?target_id=7',
      ),
    )
    expect(screen.queryByRole('button', { name: 'Copy message for your owner' })).toBeNull()
  })

  it('offers "Sign in with GitHub again" for a rejected app token', () => {
    stubNetwork([])
    failedAttempt('acme/time-data', 'invalidToken')
    renderAt('/fix?e=invalidToken&repo=acme/time-data&from=start')
    expect(screen.getByText(/GitHub no longer accepts your sign-in/)).toBeVisible()
    expect(screen.getByRole('button', { name: 'Sign in with GitHub again' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Create a new token/ })).toBeNull()
  })

  it('names the app installation step after a failed sign-in from the wizard', () => {
    stubNetwork([])
    failedAttempt('my-team/time-data', 'appNotInstalled', 'setup')
    renderAt('/fix?e=appNotInstalled&repo=my-team/time-data&from=setup')
    expect(
      screen.getByText('Most likely to redo: the setup step “Install the Workaddict app”.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open this step' })).toHaveAttribute(
      'href',
      '/setup?step=install',
    )
  })
})

describe('owner page with via=app', () => {
  it('starts with installing the app and shows no token approval', async () => {
    stubNetwork([], { ids: { acme: 42 } })
    renderAt('/approve?org=acme&repo=time-data&member=alice&via=app')
    const steps = screen.getAllByRole('listitem')
    expect(steps[0]).toHaveTextContent('Install the Workaddict app')
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Install or configure the app/ })).toHaveAttribute(
        'href',
        'https://github.com/apps/workaddict/installations/new/permissions?target_id=42',
      ),
    )
    expect(screen.queryByRole('link', { name: /Open pending requests/ })).toBeNull()
    expect(screen.queryByText(/Tired of approving tokens/)).toBeNull()
    expect(screen.getByRole('link', { name: /Open People/ })).toBeInTheDocument()
  })
})

describe('setup wizard with the GitHub App', () => {
  const save = (mode: string, org: string) =>
    localStorage.setItem(
      'workaddict.setup',
      JSON.stringify({ mode, org, repo: 'time-data', done: [], approval: null }),
    )
  const pageTitle = () => screen.getByRole('heading', { level: 2 })

  beforeEach(() => stubNetwork([], { ids: { 'my-team': 99, 'my-name': 5, ben: 6 } }))

  it('solo: repository, app installation, sign-in; no token step', async () => {
    save('solo', 'my-name')
    renderAt('/setup?step=install')
    expect(pageTitle()).toHaveTextContent('Install the Workaddict app')
    expect(screen.getByText('Step 4 of 5')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Install the Workaddict app/ })).toHaveAttribute(
        'href',
        'https://github.com/apps/workaddict/installations/new/permissions?target_id=5',
      ),
    )
    expect(screen.getByText(/Only select repositories/)).toBeInTheDocument()
  })

  it('a team on a personal account has no token step', () => {
    save('personal-team', 'ben')
    renderAt('/setup?step=token')
    // The token step does not exist on this path: the wizard opens the first open step.
    expect(pageTitle()).not.toHaveTextContent('token')
    expect(screen.getByText('Step 3 of 7')).toBeInTheDocument()
  })

  it('compares the team paths without tokens', () => {
    renderAt('/setup')
    fireEvent.click(screen.getByRole('radio', { name: /A team with an organization/ }))
    expect(screen.getByText(/On both paths nobody creates a token/)).toBeInTheDocument()
    expect(screen.getByText('Recommended')).toBeInTheDocument()
    expect(screen.queryByText(/classic token/)).toBeNull()
  })

  it('the organization path installs the app for the data repository only', async () => {
    save('team', 'my-team')
    renderAt('/setup?step=install')
    expect(screen.getByText(/Install the Workaddict app on my-team/)).toBeInTheDocument()
    expect(screen.getByText(/Only select repositories/)).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.getByRole('link', { name: /Install the Workaddict app/ })).toHaveAttribute(
        'href',
        expect.stringContaining('target_id=99'),
      ),
    )
  })

  it('signs in with GitHub on the last page', () => {
    save('team', 'my-team')
    renderAt('/setup?step=signIn')
    expect(screen.getByRole('button', { name: 'Sign in with GitHub' })).toBeInTheDocument()
    expect(screen.queryByLabelText('GitHub token')).toBeNull()
  })
})

describe('join flow with the GitHub App', () => {
  it('a personal repository needs no classic token', () => {
    renderAt('/join?repo=ben/time-data&kind=user')
    fireEvent.click(screen.getByRole('button', { name: 'I can see it' }))
    expect(screen.getByRole('button', { name: 'Sign in with GitHub' })).toBeEnabled()
    expect(screen.queryByText(/classic/i)).toBeNull()
    expect(screen.queryByLabelText('GitHub token')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Sign in with a token instead' }))
    expect(screen.getByLabelText('GitHub token')).toBeInTheDocument()
  })

  it('keeps the sign-in locked until the member can see the repository', () => {
    renderAt('/join?repo=my-team/time-data')
    expect(screen.queryByRole('button', { name: 'Sign in with GitHub' })).toBeNull()
    expect(screen.getByText('Three short steps. Please do them in this order.')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'I can see it' }))
    expect(screen.getByRole('button', { name: 'Sign in with GitHub' })).toBeInTheDocument()
  })
})

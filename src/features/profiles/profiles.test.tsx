import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { App } from '../../app/App'
import { ConfirmProvider } from '../../components/Modal'
import { ToastProvider } from '../../components/Toasts'
import '../../i18n'
import { FakeGitHub } from '../../storage/github/fakeGitHub'
import { AuthProvider } from '../auth/AuthContext'
import { signInAttempt } from '../auth/signInAttempt'
import { encodeBase64 } from '../../storage/github/base64'
import { TEST_ITERATIONS } from './testVault'
import { clearTimerProbeCache, probeTimers } from './timerProbe'
import {
  emptyVault,
  openVault,
  saveProfile,
  sealVault,
  setRejected,
  tokenOf,
  type NewToken,
  type VaultBlob,
  type VaultData,
} from './vault'
import { deriveKey, newKdf } from './vaultCrypto'
import {
  createVaultStore,
  getVault,
  PASSWORD_ASKED_KEY,
  resetVaultForTests,
  type VaultStore,
} from './vaultStore'
import { browserEnv, VAULT_KEY, type VaultEnv } from './vaultSync'

const PASS = 'correct horse battery'
const ACME = 'github_pat_acme'
const GLOBEX = 'github_pat_globex'
const acmeToken: NewToken = { token: ACME, owner: 'acme', login: 'anna', kind: 'fineGrained' }
const globexToken: NewToken = { token: GLOBEX, owner: 'globex', login: 'anna', kind: 'fineGrained' }

let repos: FakeGitHub[]

/** One fake GitHub per repository; `/user` and owner lookups go to the first. */
function routeFetch(): typeof fetch {
  return async (input, init) => {
    const path = new URL(String(input)).pathname
    const m = /^\/repos\/([^/]+)\/([^/]+)/.exec(path)
    const gh = m
      ? repos.find(
          (g) =>
            g.owner.toLowerCase() === m[1]!.toLowerCase() &&
            g.repo.toLowerCase() === decodeURIComponent(m[2]!).toLowerCase(),
        )
      : repos[0]
    if (!gh) {
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
    }
    return gh.fetch(input, init)
  }
}

function setUsers(users: Record<string, string>) {
  for (const gh of repos) gh.users = { ...users }
}

function newStore(env: Partial<VaultEnv> = {}): VaultStore {
  const store = createVaultStore({ ...browserEnv(), ...env }, { iterations: TEST_ITERATIONS })
  resetVaultForTests(store)
  return store
}

/** A store whose browser refuses to keep the device key (IndexedDB unavailable). */
function storeWithoutKeys(): VaultStore {
  return newStore({
    keys: {
      get: async () => undefined,
      set: async () => {
        throw new Error('IndexedDB unavailable')
      },
      remove: async () => {},
    },
  })
}

/** A vault with the optional password. */
async function passwordStore(data: VaultData) {
  const store = newStore()
  await store.create(data)
  await store.setPassword(PASS)
  return store
}

function sample(): VaultData {
  let [data] = saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acmeToken, 1)
  ;[data] = saveProfile(data, { repo: 'globex/hours', branch: 'main' }, globexToken, 2)
  return data
}

function renderApp(path = '/') {
  window.location.hash = `#${path}`
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const clear = vi.spyOn(queryClient, 'clear')
  render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ConfirmProvider>
          <AuthProvider>
            <App />
          </AuthProvider>
        </ConfirmProvider>
      </ToastProvider>
    </QueryClientProvider>,
  )
  return { queryClient, clear }
}

const avatar = () => screen.findByRole('button', { name: 'anna' }, { timeout: 3000 })

async function openMenu() {
  fireEvent.click(await avatar())
  return screen.getByRole('menu')
}

async function currentRepo() {
  const menu = await openMenu()
  const label = menu.querySelector('.menu-label')!.textContent
  fireEvent.click(await avatar())
  return label
}

beforeEach(() => {
  repos = [
    new FakeGitHub('acme', 'time-data'),
    new FakeGitHub('acme', 'other-data'),
    new FakeGitHub('globex', 'hours'),
  ]
  setUsers({ [ACME]: 'anna', [GLOBEX]: 'anna' })
  vi.stubGlobal('fetch', routeFetch())
})

afterEach(async () => {
  await getVault().forget()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  signInAttempt.clear()
  clearTimerProbeCache()
  window.location.hash = ''
})

describe('profile sessions', () => {
  it('opens the most recently used profile and switches with one click', async () => {
    const store = newStore()
    await store.create(sample())
    const { clear } = renderApp()
    expect(await currentRepo()).toContain('globex/hours')
    const chip = () => document.querySelector('.header .project-chip')!
    expect(chip()).toHaveTextContent('globex/hours')
    expect(chip()).not.toHaveClass('is-switched')

    const menu = await openMenu()
    expect(within(menu).getByRole('menuitemradio', { name: /globex\/hours/ })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(within(menu).getByRole('menuitem', { name: /Add workspace/ })).toBeInTheDocument()
    clear.mockClear()
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: /acme\/time-data/ }))
    await waitFor(async () => expect(await currentRepo()).toContain('acme/time-data'))
    expect(chip()).toHaveTextContent('acme/time-data')
    expect(chip()).toHaveClass('is-switched')
    expect(clear).toHaveBeenCalled()
    expect(sessionStorage.getItem('workaddict.activeProfile')).toBe(
      store.getSnapshot().data!.profiles.find((p) => p.repo === 'acme/time-data')!.id,
    )
  })

  it('offers "Lock" in the menu only with a password', async () => {
    const store = newStore()
    await store.create(sample())
    renderApp()
    let menu = await openMenu()
    expect(within(menu).queryByRole('menuitem', { name: 'Lock' })).toBeNull()
    fireEvent.click(await avatar())

    await act(() => store.setPassword(PASS))
    menu = await openMenu()
    expect(within(menu).getByRole('menuitem', { name: 'Lock' })).toBeInTheDocument()
  })

  it('opens the switcher from the workspace pill and renames a workspace', async () => {
    const store = newStore()
    await store.create(sample())
    renderApp('/settings')
    const pill = await screen.findByRole('button', {
      name: 'Workspace: globex/hours. Switch workspace',
    })
    fireEvent.click(pill)
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.click(pill)
    expect(screen.queryByRole('menu')).toBeNull()

    fireEvent.click(await screen.findByRole('button', { name: 'Rename: globex/hours' }))
    fireEvent.change(screen.getByLabelText('Workspace name'), {
      target: { value: 'Globex client' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(
      await screen.findByRole('button', { name: 'Workspace: Globex client. Switch workspace' }),
    ).toBeInTheDocument()
    expect(store.getSnapshot().data!.profiles.find((p) => p.repo === 'globex/hours')!.label).toBe(
      'Globex client',
    )
    expect(localStorage.getItem(VAULT_KEY)).not.toContain('Globex client')
  })

  it('marks a rejected token and shows the profile picker', async () => {
    const store = newStore()
    await store.create(sample())
    setUsers({ [ACME]: 'anna' })
    renderApp()
    expect(await screen.findByRole('heading', { name: 'Choose a workspace' })).toBeInTheDocument()
    expect(screen.getByText(/GitHub rejected the saved token/)).toBeInTheDocument()
    const rejected = screen.getByRole('link', { name: /globex\/hours.*Token rejected/ })
    expect(rejected).toHaveAttribute('href', '#/fix?e=invalidToken&repo=globex/hours&from=profile')
    const data = store.getSnapshot().data!
    expect(data.tokens.find((t) => t.token === GLOBEX)?.rejected).toBe(true)
    expect(localStorage.getItem(VAULT_KEY)).not.toContain(GLOBEX)
  })

  it('keeps tokens out of plaintext storage', async () => {
    const store = newStore()
    await store.create(sample())
    renderApp()
    await avatar()
    const everything = JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage })
    for (const secret of [ACME, GLOBEX, 'acme/time-data', 'globex/hours']) {
      expect(everything).not.toContain(secret)
    }
  })
})

describe('sign-in', () => {
  async function signIn(token: string) {
    renderApp('/login')
    fireEvent.change(await screen.findByLabelText('Data repository'), {
      target: { value: 'acme/time-data' },
    })
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: token } })
    expect(screen.getByLabelText(/Stay signed in on this device/)).toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
  }

  it('checks first, then saves a device vault and opens the tracker without a password', async () => {
    const store = newStore()
    await store.init()
    await signIn(ACME)
    expect(screen.queryByLabelText(/password/i)).toBeNull()
    expect(await currentRepo()).toContain('acme/time-data')
    expect(store.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(store.getSnapshot().data!.profiles.map((p) => p.repo)).toEqual(['acme/time-data'])
  })

  it('shows the workspace to a signed-in user who opens the sign-in page', async () => {
    const store = newStore()
    await store.create(sample())
    renderApp('/login')
    expect(await currentRepo()).toContain('globex/hours')
    expect(window.location.hash).toBe('#/')
  })

  it('creates no vault when GitHub rejects the token', async () => {
    const store = newStore()
    await store.init()
    await signIn('github_pat_bad')
    expect(
      await screen.findByRole('heading', { level: 1, name: /GitHub rejected this token/ }),
    ).toBeInTheDocument()
    expect(store.getSnapshot().status).toBe('none')
    expect(localStorage.getItem(VAULT_KEY)).toBeNull()
  })

  it('falls back to this tab only when the browser cannot store the key', async () => {
    const store = storeWithoutKeys()
    await store.init()
    await signIn(ACME)
    expect(await currentRepo()).toContain('acme/time-data')
    expect(screen.getByText(/cannot save sign-ins/)).toBeInTheDocument()
    expect(localStorage.getItem(VAULT_KEY)).toBeNull()
    expect(sessionStorage.getItem('workaddict.session')).toBeTruthy()
  })

  it('explains that saved workspaces could not be opened when the device key is gone', async () => {
    const store = newStore()
    await store.create(sample())
    resetVaultForTests(null)
    newStore({ keys: { get: async () => undefined, set: async () => {}, remove: async () => {} } })
    renderApp()
    expect(await screen.findByText(/could not be opened. Please sign in again/)).toBeInTheDocument()
    expect(window.location.hash).toBe('#/login')
  })
})

describe('start page', () => {
  it('asks for the password without showing repository names', async () => {
    const store = await passwordStore(sample())
    await store.lock()
    renderApp()
    expect(
      await screen.findByRole('heading', { name: 'Unlock your workspaces' }),
    ).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/acme|globex/)
    expect(screen.getAllByLabelText(/password/i)).toHaveLength(1)
    expect(screen.queryByRole('checkbox')).toBeNull()

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'wrong one!!' } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password')
    expect(store.getSnapshot().status).toBe('locked')

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: PASS } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    expect(await currentRepo()).toContain('globex/hours')
  })

  it('shows the unlock screen on the sign-in page too', async () => {
    const store = await passwordStore(sample())
    await store.lock()
    renderApp('/login')
    expect(
      await screen.findByRole('heading', { name: 'Unlock your workspaces' }),
    ).toBeInTheDocument()
  })

  it('locks from the menu', async () => {
    const store = await passwordStore(sample())
    renderApp()
    const menu = await openMenu()
    fireEvent.click(within(menu).getByRole('menuitem', { name: 'Lock' }))
    expect(
      await screen.findByRole('heading', { name: 'Unlock your workspaces' }),
    ).toBeInTheDocument()
    expect(store.getSnapshot().status).toBe('locked')
  })

  it('resets after a forgotten password', async () => {
    const store = await passwordStore(sample())
    await store.lock()
    renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'Forgot password?' }))
    expect(screen.getByText(/Nothing changes on GitHub/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reset workspaces' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Reset workspaces' }))
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(window.location.hash).toBe('#/login')
    expect(localStorage.getItem(VAULT_KEY)).toBeNull()
  })

  it('signs in without saving from the unlock screen', async () => {
    const store = await passwordStore(sample())
    await store.lock()
    renderApp()
    fireEvent.click(await screen.findByRole('button', { name: 'Sign in without saving' }))
    expect(await screen.findByLabelText(/Stay signed in on this device/)).not.toBeChecked()
    expect(window.location.hash).toBe('#/login')
  })
})

describe('password in settings', () => {
  it('sets, changes and removes the password', async () => {
    const store = newStore()
    await store.create(sample())
    renderApp('/settings')
    const section = await screen.findByRole('region', { name: 'Workspaces' })
    expect(within(section).queryByRole('button', { name: 'Change password' })).toBeNull()
    expect(within(section).queryByRole('radio')).toBeNull()

    fireEvent.click(within(section).getByRole('button', { name: 'Lock with a password' }))
    let dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('New password'), { target: { value: PASS } })
    fireEvent.change(within(dialog).getByLabelText('Repeat the password'), {
      target: { value: PASS },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Lock with a password' }))
    await waitFor(() => expect(store.getSnapshot().protection).toBe('password'))

    fireEvent.click(await within(section).findByRole('button', { name: 'Change password' }))
    dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Current password'), {
      target: { value: PASS },
    })
    fireEvent.change(within(dialog).getByLabelText('New password'), {
      target: { value: 'blue river lamp' },
    })
    fireEvent.change(within(dialog).getByLabelText('Repeat the password'), {
      target: { value: 'blue river lamp' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Change password' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await store.verify(PASS)).toBe(false)
    expect(await store.verify('blue river lamp')).toBe(true)

    fireEvent.click(within(section).getByRole('button', { name: 'Remove password' }))
    dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Current password'), {
      target: { value: 'wrong one!!' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove password' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Wrong password')
    fireEvent.change(within(dialog).getByLabelText('Current password'), {
      target: { value: 'blue river lamp' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove password' }))
    await waitFor(() => expect(store.getSnapshot().protection).toBe('device'))
    expect(
      await within(section).findByRole('button', { name: 'Lock with a password' }),
    ).toBeInTheDocument()
  })
})

describe('migrated "ask on every visit" vault', () => {
  async function seedV1Ask() {
    const kdf = newKdf(TEST_ITERATIONS)
    const key = await deriveKey(PASS, kdf)
    const blob = { ...(await sealVault(key, kdf, sample(), 1)), v: 1 }
    localStorage.setItem(VAULT_KEY, JSON.stringify(blob))
  }

  async function unlock() {
    fireEvent.change(await screen.findByLabelText('Password'), { target: { value: PASS } })
    fireEvent.click(screen.getByRole('button', { name: 'Unlock' }))
    return screen.findByRole('dialog', { name: 'Keep asking for your password?' })
  }

  it('asks once whether to keep the password', async () => {
    await seedV1Ask()
    newStore()
    renderApp()
    const dialog = await unlock()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Keep password' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(localStorage.getItem(PASSWORD_ASKED_KEY)).toBe('done')
    expect(getVault().getSnapshot().protection).toBe('password')
  })

  it('"Remove password" makes the next start prompt-free', async () => {
    await seedV1Ask()
    newStore()
    renderApp()
    const dialog = await unlock()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remove password' }))
    await waitFor(() => expect(getVault().getSnapshot().protection).toBe('device'))

    // A later visit: a fresh store opens without asking.
    const next = newStore()
    await next.init()
    expect(next.getSnapshot()).toMatchObject({ status: 'unlocked', askKeepPassword: false })
  })
})

describe('adding a project', () => {
  async function signedInToAcme() {
    const store = newStore()
    const [data] = saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acmeToken)
    await store.create(data)
    renderApp()
    await avatar()
    return store
  }

  async function goToAdd(repo: string) {
    const menu = await openMenu()
    fireEvent.click(within(menu).getByRole('menuitem', { name: /Add workspace/ }))
    fireEvent.change(await screen.findByLabelText('Data repository'), { target: { value: repo } })
  }

  it('reuses the token of the same owner', async () => {
    const store = await signedInToAcme()
    await goToAdd('acme/other-data')
    expect(screen.getByLabelText('Use your token for acme')).toBeChecked()
    expect(screen.queryByLabelText('GitHub token')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Add workspace' }))
    await waitFor(async () => expect(await currentRepo()).toContain('acme/other-data'))
    const data = store.getSnapshot().data!
    expect(data.tokens).toHaveLength(1)
    expect(data.profiles.map((p) => p.repo).sort()).toEqual(['acme/other-data', 'acme/time-data'])
  })

  it('asks for a new token for another organization', async () => {
    await signedInToAcme()
    await goToAdd('globex/hours')
    expect(screen.queryByLabelText('Use your token for acme')).toBeNull()
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: GLOBEX } })
    fireEvent.click(screen.getByRole('button', { name: 'Add workspace' }))
    await waitFor(async () => expect(await currentRepo()).toContain('globex/hours'))
  })

  it('shows the fix page while staying signed in', async () => {
    await signedInToAcme()
    await goToAdd('globex/hours')
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: 'github_pat_bad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add workspace' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: /GitHub rejected this token/ }),
    ).toBeInTheDocument()
    expect(window.location.hash).toBe('#/fix?e=invalidToken&repo=globex/hours&from=add')
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: 'Change token or repository' }))
    expect(await screen.findByLabelText('Data repository')).toHaveValue('globex/hours')
    fireEvent.click(screen.getByRole('link', { name: '← Back' }))
    expect(await currentRepo()).toContain('acme/time-data')
  })

  it('opens an existing profile instead of adding it twice', async () => {
    await signedInToAcme()
    await goToAdd('ACME/time-data')
    expect(screen.getByText('You already have a workspace for acme/time-data.')).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Replace token for this workspace' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add workspace' })).toBeDisabled()
  })

  it('offers the setup wizard and invite links next to an existing repository', async () => {
    await signedInToAcme()
    await goToAdd('acme/other-data')
    expect(screen.getByLabelText(/Existing data repository/)).toBeChecked()

    fireEvent.click(screen.getByLabelText(/Set up a new data repository/))
    expect(screen.queryByLabelText('Data repository')).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: 'Start setup →' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Set up a team' })).toBeVisible()
    expect(screen.queryByRole('navigation', { name: 'Main' })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: '← Back' }))

    fireEvent.click(await screen.findByLabelText(/I have an invite link/))
    const field = screen.getByLabelText('Invite link')
    fireEvent.change(field, { target: { value: 'not a repo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Open invite' }))
    expect(screen.getByRole('alert')).toHaveTextContent(/neither an invite link/)
    expect(window.location.hash).toBe('#/add-project')

    fireEvent.change(field, {
      target: { value: 'https://workaddict.me/#/join?repo=globex/hours&kind=user' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Open invite' }))
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Join globex/hours' }),
    ).toBeVisible()
    expect(window.location.hash).toBe('#/join?repo=globex/hours&kind=user')
  })

  it('adds the repository of a join link as a workspace while signed in', async () => {
    const store = await signedInToAcme()
    window.location.hash = '#/join?repo=globex/hours'
    fireEvent.click(await screen.findByRole('button', { name: 'I can see it' }))
    expect(screen.queryByLabelText(/Stay signed in on this device/)).toBeNull()
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: GLOBEX } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(async () => expect(await currentRepo()).toContain('globex/hours'))
    const data = store.getSnapshot().data!
    expect(data.profiles.map((p) => p.repo).sort()).toEqual(['acme/time-data', 'globex/hours'])
  })

  it('keeps the current workspace when the join sign-in fails', async () => {
    await signedInToAcme()
    window.location.hash = '#/join?repo=globex/hours'
    fireEvent.click(await screen.findByRole('button', { name: 'I can see it' }))
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: 'github_pat_bad' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await screen.findByRole('heading', { level: 1, name: /GitHub rejected this token/ })
    expect(window.location.hash).toBe('#/fix?e=invalidToken&repo=globex/hours&from=join')
    fireEvent.click(screen.getByRole('link', { name: 'Change token or repository' }))
    expect(await screen.findByLabelText('GitHub token')).toHaveValue('github_pat_bad')
    fireEvent.click(screen.getByRole('link', { name: '← Back' }))
    expect(await screen.findByLabelText(/Existing data repository/)).toBeChecked()
    window.location.hash = '#/'
    expect(await currentRepo()).toContain('acme/time-data')
  })

  it('shows the invalid invite notice on the add page while signed in', async () => {
    await signedInToAcme()
    window.location.hash = '#/join?repo=not%20a%20repo'
    expect(await screen.findByRole('heading', { level: 1, name: 'Add a workspace' })).toBeVisible()
    expect(screen.getByRole('note')).toHaveTextContent(/This invite link is invalid/)
  })

  it('adds the repository from the setup wizard with the reused token', async () => {
    localStorage.setItem(
      'workaddict.setup',
      '{"mode":"team","org":"acme","repo":"other-data","done":["org","repo","base","approval","invite","token","share"]}',
    )
    const store = await signedInToAcme()
    window.location.hash = '#/setup?step=signIn'
    expect(await screen.findByLabelText('Use your token for acme')).toBeChecked()
    expect(screen.queryByLabelText(/Stay signed in on this device/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(async () => expect(await currentRepo()).toContain('acme/other-data'))
    const data = store.getSnapshot().data!
    expect(data.tokens).toHaveLength(1)
    expect(data.profiles.map((p) => p.repo).sort()).toEqual(['acme/other-data', 'acme/time-data'])
  })
})

describe('replacing a rejected token', () => {
  it('repairs every profile that used it', async () => {
    const store = newStore()
    let [data] = saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acmeToken, 2)
    ;[data] = saveProfile(data, { repo: 'acme/other-data', branch: 'main' }, acmeToken, 1)
    await store.create(setRejected(data, ACME, true))
    setUsers({ github_pat_new: 'anna' })
    renderApp()

    fireEvent.click(await screen.findByRole('link', { name: /acme\/time-data.*Token rejected/ }))
    fireEvent.click(await screen.findByRole('link', { name: 'Replace token for this workspace' }))
    expect(await screen.findByLabelText('Data repository')).toHaveAttribute('readonly')
    fireEvent.change(screen.getByLabelText('GitHub token'), { target: { value: 'github_pat_new' } })
    fireEvent.click(screen.getByRole('button', { name: 'Replace token' }))

    await waitFor(async () => expect(await currentRepo()).toContain('acme/time-data'))
    const after = store.getSnapshot().data!
    expect(after.tokens).toEqual([expect.objectContaining({ token: 'github_pat_new' })])
    expect(after.profiles.every((p) => !tokenOf(after, p)?.rejected)).toBe(true)
  })
})

describe('switcher marks', () => {
  it('marks profiles with a rejected token in the menu', async () => {
    const store = newStore()
    let [data] = saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acmeToken, 2)
    ;[data] = saveProfile(data, { repo: 'globex/hours', branch: 'main' }, globexToken, 1)
    await store.create(setRejected(data, GLOBEX, true))
    renderApp()
    const menu = await openMenu()
    expect(
      within(menu).getByRole('menuitem', { name: /globex\/hours.*Token rejected/ }),
    ).toBeInTheDocument()
  })

  it('finds a running timer in another profile, at most 4 requests at a time', async () => {
    let data = emptyVault()
    for (let i = 0; i < 6; i++) {
      ;[data] = saveProfile(data, { repo: `acme/repo${i}`, branch: 'main' }, acmeToken)
    }
    let inFlight = 0
    let peak = 0
    const fetchFn: typeof fetch = async (input) => {
      inFlight++
      peak = Math.max(peak, inFlight)
      await new Promise((r) => setTimeout(r, 5))
      inFlight--
      const url = String(input)
      if (url.includes('/repos/acme/repo2/contents/timers/anna.json')) {
        const timer = { id: 't1', login: 'anna', start: '2026-10-07T08:00:00Z' }
        return new Response(JSON.stringify({ content: encodeBase64(JSON.stringify(timer)) }))
      }
      if (url.includes('repo3')) return new Response('{}', { status: 500 })
      return new Response(JSON.stringify({ message: 'Not Found' }), { status: 404 })
    }
    const ids = data.profiles.map((p) => p.id)
    const running = await probeTimers(data, ids, fetchFn)
    expect([...running]).toEqual([data.profiles[2]!.id])
    expect(peak).toBeLessThanOrEqual(4)
  })
})

describe('export, import and migration', () => {
  /** An export made on another device. */
  async function exportedFile(data = sample(), password = PASS) {
    const other = createVaultStore(
      { ...browserEnv(), channel: null, storage: memoryStorage(), keys: memoryKeys() },
      { iterations: TEST_ITERATIONS },
    )
    await other.create(data)
    const blob = await other.exportFile(password)
    other.dispose()
    return new File([JSON.stringify(blob)], 'workaddict-workspaces-2026-10-07.json', {
      type: 'application/json',
    })
  }

  /** A file exported before the device key: the vault blob itself, sealed with its passphrase. */
  async function oldExportFile(password = PASS) {
    const kdf = newKdf(TEST_ITERATIONS)
    const { format, v, check, iv, data } = await sealVault(
      await deriveKey(password, kdf),
      kdf,
      sample(),
      1,
    )
    const blob = { format, v: Math.min(v, 1), kdf, check, iv, data }
    return new File([JSON.stringify(blob)], 'old.json', { type: 'application/json' })
  }

  function chooseFile(file: File) {
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!
    fireEvent.change(input, { target: { files: [file] } })
  }

  async function importWith(password: string) {
    fireEvent.change(await screen.findByLabelText('File password'), {
      target: { value: password },
    })
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Import workspaces' }),
    )
  }

  it('imports on a new device without a password and opens the most recent profile', async () => {
    newStore()
    const file = await exportedFile()
    renderApp('/login')
    fireEvent.click(await screen.findByRole('button', { name: 'Import workspaces' }))
    chooseFile(file)
    await importWith(PASS)
    expect(await currentRepo()).toContain('globex/hours')
    expect(getVault().getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('imports a file exported by an earlier version', async () => {
    newStore()
    const file = await oldExportFile()
    renderApp('/login')
    fireEvent.click(await screen.findByRole('button', { name: 'Import workspaces' }))
    chooseFile(file)
    await importWith(PASS)
    expect(await currentRepo()).toContain('globex/hours')
  })

  it('refuses a wrong file password and leaves the vault unchanged', async () => {
    const store = newStore()
    const [local] = saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acmeToken)
    await store.create(local)
    const file = await exportedFile(sample(), 'another password')
    renderApp('/settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Import workspaces' }))
    chooseFile(file)
    await importWith(PASS)
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong password for this file')
    const data = store.getSnapshot().data!
    expect(data.profiles.map((p) => p.repo)).toEqual(['acme/time-data'])
    expect(data.tokens.map((t) => t.token)).toEqual([ACME])
  })

  it('merges by repository and asks about a different token', async () => {
    const store = await passwordStore(
      saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acmeToken)[0],
    )
    let [imported] = saveProfile(
      emptyVault(),
      { repo: 'acme/time-data', branch: 'main' },
      {
        ...acmeToken,
        token: 'github_pat_acme2',
      },
    )
    ;[imported] = saveProfile(imported, { repo: 'globex/hours', branch: 'main' }, globexToken)
    const file = await exportedFile(imported, 'file password')
    renderApp('/settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Import workspaces' }))
    chooseFile(file)
    await importWith('file password')
    expect(
      await screen.findByText('acme/time-data has a different token in the file'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByLabelText('Use the imported token'))
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Import workspaces' }),
    )
    await waitFor(() => expect(store.getSnapshot().data!.profiles).toHaveLength(2))
    const data = store.getSnapshot().data!
    expect(data.tokens.map((t) => t.token).sort()).toEqual(['github_pat_acme2', GLOBEX])
    // The vault keeps its own password.
    expect(await store.verify(PASS)).toBe(true)
  })

  it('exports with a file password entered twice', async () => {
    const store = newStore()
    await store.create(sample())
    const created: Blob[] = []
    URL.createObjectURL = (b: Blob) => (created.push(b), 'blob:x')
    URL.revokeObjectURL = () => {}
    renderApp('/settings')
    fireEvent.click(await screen.findByRole('button', { name: 'Export workspaces' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent(/useless/)
    fireEvent.change(within(dialog).getByLabelText('File password'), {
      target: { value: 'blue river lamp' },
    })
    fireEvent.change(within(dialog).getByLabelText('Repeat the password'), {
      target: { value: 'blue river lam' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Export workspaces' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('do not match')
    expect(created).toHaveLength(0)

    fireEvent.change(within(dialog).getByLabelText('Repeat the password'), {
      target: { value: 'blue river lamp' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Export workspaces' }))
    await waitFor(() => expect(created).toHaveLength(1))
    const text = await created[0]!.text()
    const blob = JSON.parse(text) as VaultBlob
    expect(blob.rev).toBeUndefined()
    expect(blob.v).toBe(1)
    expect(text).not.toMatch(/acme|globex|github_pat/)
    if (blob.kdf.name !== 'PBKDF2') throw new Error('not a password file')
    const opened = await openVault(await deriveKey('blue river lamp', blob.kdf), blob)
    expect(opened?.profiles).toHaveLength(2)
  })

  it('moves a plaintext session into a device vault without asking', async () => {
    newStore()
    localStorage.setItem(
      'workaddict.session',
      JSON.stringify({ mode: 'github', token: ACME, repo: 'acme/time-data', branch: 'main' }),
    )
    renderApp()
    expect(await currentRepo()).toContain('acme/time-data')
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(localStorage.getItem('workaddict.session')).toBeNull())
    expect(getVault().getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(
      getVault()
        .getSnapshot()
        .data!.profiles.map((p) => p.repo),
    ).toEqual(['acme/time-data'])
    const menu = await openMenu()
    expect(within(menu).queryByRole('menuitem', { name: 'Lock' })).toBeNull()
  })

  it('keeps a plaintext session when the browser cannot store the key', async () => {
    storeWithoutKeys()
    localStorage.setItem(
      'workaddict.session',
      JSON.stringify({ mode: 'github', token: ACME, repo: 'acme/time-data', branch: 'main' }),
    )
    renderApp()
    expect(await currentRepo()).toContain('acme/time-data')
    expect(localStorage.getItem('workaddict.session')).toBeTruthy()
    expect(localStorage.getItem(VAULT_KEY)).toBeNull()
  })
})

function memoryStorage() {
  const map = new Map<string, string>()
  return {
    get: (k: string) => map.get(k) ?? null,
    set: (k: string, v: string) => void map.set(k, v),
    remove: (k: string) => void map.delete(k),
  }
}

function memoryKeys(): VaultEnv['keys'] {
  let key: CryptoKey | undefined
  return {
    get: async () => key,
    set: async (k) => void (key = k),
    remove: async () => void (key = undefined),
  }
}

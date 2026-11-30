import { vi } from 'vitest'
import { getBrowserAiTools } from '../../ai/setting'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import '../../i18n'
import { createMemoryAdapter, MemoryFileStore } from '../../storage'
import { renderWithSession } from '../../test/renderWithSession'
import { AiSection } from './AiSection'
import ConnectAiPage from './ConnectAiPage'

const alice = { login: 'alice', avatarUrl: null }
const bob = { login: 'bob', avatarUrl: null }

describe('AI assistants setting', () => {
  it('lets a team leader turn marking on', async () => {
    const adapter = createMemoryAdapter(alice, { collaborators: [alice], admins: ['alice'] })
    await renderWithSession(<AiSection />, adapter)
    const box = (await screen.findByRole('checkbox', {
      name: 'Mark AI entries',
    })) as HTMLInputElement
    await waitFor(() => expect(box).not.toBeDisabled())
    expect(box.checked).toBe(false)
    fireEvent.click(box)
    await waitFor(async () => expect((await adapter.getWorkspace()).markAiEntries).toBe(true))
  })

  it('shows the setting read-only to other roles', async () => {
    const store = new MemoryFileStore()
    await createMemoryAdapter(alice, { store, admins: ['alice'] }).init()
    const adapter = createMemoryAdapter(bob, {
      store,
      admins: ['alice'],
      collaborators: [alice, bob],
    })
    await renderWithSession(<AiSection />, adapter)
    expect(await screen.findByRole('checkbox', { name: 'Mark AI entries' })).toBeDisabled()
    expect(screen.getByText(/Only team leaders can change this/)).toBeTruthy()
  })
})

describe('Browser AI tools setting (beta)', () => {
  afterEach(() => localStorage.clear())

  it('is off by default, turns on for this browser and offers the prompt', async () => {
    const adapter = createMemoryAdapter(alice, { collaborators: [alice], admins: ['alice'] })
    await renderWithSession(<AiSection />, adapter)
    const box = screen.getByRole('checkbox', {
      name: /Let AI agents in this browser use Workaddict/,
    }) as HTMLInputElement
    expect(box.checked).toBe(false)
    expect(screen.queryByRole('button', { name: /Copy prompt for Claude/ })).toBeNull()

    fireEvent.click(box)
    expect(box.checked).toBe(true)
    expect(getBrowserAiTools()).toBe(true)
    expect(await screen.findByText('AI agents in this browser can now use Workaddict')).toBeTruthy()

    const writeText = vi.fn(async () => {})
    Object.assign(navigator, { clipboard: { writeText } })
    fireEvent.click(screen.getByRole('button', { name: /Copy prompt for Claude/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(writeText.mock.calls[0]).toEqual([expect.stringMatching(/window\.workaddict\.describe/)])
  })
})

describe('ConnectAiPage', () => {
  it("fills in the team's data repository and no token", async () => {
    const adapter = createMemoryAdapter(alice, { admins: ['alice'] })
    await renderWithSession(<ConnectAiPage />, adapter, undefined, {
      mode: 'github',
      token: 'github_pat_SECRET',
      repo: 'acme/time-data',
      branch: 'main',
    })
    fireEvent.click(screen.getByRole('button', { name: 'Windows' }))
    expect(screen.getByText(/setx WORKADDICT_REPO "acme\/time-data"/)).toBeTruthy()
    expect(document.body.textContent).not.toContain('SECRET')
  })
})

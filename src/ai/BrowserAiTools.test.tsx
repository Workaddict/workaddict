import { QueryClient } from '@tanstack/react-query'
import { act, screen, waitFor } from '@testing-library/react'
import { vi } from 'vitest'
import '../i18n'
import { createMemoryAdapter } from '../storage'
import { renderWithSession } from '../test/renderWithSession'
import { BrowserAiChip, BrowserAiTools } from './BrowserAiTools'
import type { PageApi } from './pageApi'
import { setBrowserAiTools } from './setting'

const alice = { login: 'alice', avatarUrl: null }
const api = () => (window as unknown as { workaddict?: PageApi }).workaddict

function adapter() {
  return createMemoryAdapter(alice, { collaborators: [alice], admins: ['alice'] })
}

afterEach(() => {
  localStorage.clear()
})

describe('BrowserAiTools', () => {
  it('offers nothing while the setting is off', async () => {
    await renderWithSession(<BrowserAiTools />, adapter())
    await act(async () => {})
    expect(api()).toBeUndefined()
    expect(screen.queryByText(/window\.workaddict\.describe/)).toBeNull()
  })

  it('installs the tools when turned on, and removes them when turned off', async () => {
    await renderWithSession(<BrowserAiTools />, adapter())
    act(() => setBrowserAiTools(true))
    await waitFor(() => expect(api()).toBeDefined())
    expect(screen.getByText(/window\.workaddict\.describe/)).toBeTruthy()
    expect(await api()!.whoami({})).toMatchObject({ login: 'alice' })
    act(() => setBrowserAiTools(false))
    expect(api()).toBeUndefined()
  })

  it('removes the tools when the session ends', async () => {
    setBrowserAiTools(true)
    const view = await renderWithSession(<BrowserAiTools />, adapter())
    await waitFor(() => expect(api()).toBeDefined())
    view.unmount()
    expect(api()).toBeUndefined()
  })

  it('refreshes entries and shows a notice after an AI write', async () => {
    setBrowserAiTools(true)
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const invalidate = vi.spyOn(qc, 'invalidateQueries')
    const view = await renderWithSession(<BrowserAiTools />, adapter(), qc)
    await waitFor(() => expect(api()).toBeDefined())
    await act(async () => {
      await api()!.add_entries({
        client: 'Claude in Chrome',
        entries: [{ start: '2026-10-14 09:00', end: '2026-10-14 12:00', description: 'Work' }],
      })
    })
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['entries'] })
    expect(await screen.findByText('Claude in Chrome added 1 entry')).toBeTruthy()

    await act(async () => {
      await api()!.start_timer({})
    })
    expect(await screen.findByText('Browser AI started your timer')).toBeTruthy()
    view.unmount()
  })
})

describe('BrowserAiChip', () => {
  it('shows "Beta: AI tools on" only while enabled, linking to Settings', async () => {
    await renderWithSession(<BrowserAiChip />, adapter())
    expect(screen.queryByRole('link', { name: 'Beta: AI tools on' })).toBeNull()
    act(() => setBrowserAiTools(true))
    const link = screen.getByRole('link', { name: 'Beta: AI tools on' })
    expect(link.getAttribute('href')).toBe('/settings')
  })
})

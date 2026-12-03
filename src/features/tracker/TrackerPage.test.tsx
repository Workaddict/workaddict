import { act, fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Member, TimeEntry } from '../../domain/types'
import '../../i18n'
import { createMemoryAdapter, MemoryFileStore } from '../../storage'
import { renderWithSession } from '../../test/renderWithSession'
import { TrackerPage } from './TrackerPage'

const alice = { login: 'alice', avatarUrl: null } // owner → team leader
const bob = { login: 'bob', avatarUrl: null }
const carol = { login: 'carol', avatarUrl: null } // editor

function entry(login: string, description: string): TimeEntry {
  const start = new Date(Date.now() - 2 * 3600_000)
  return {
    id: `e-${login}`,
    login,
    start: start.toISOString(),
    end: new Date(start.getTime() + 3600_000).toISOString(),
    description,
    projectId: null,
    tagIds: [],
    createdAt: start.toISOString(),
    updatedAt: start.toISOString(),
  }
}

function setup(me: Member) {
  const files: Record<string, unknown> = { 'roles.json': { roles: { carol: 'editor' } } }
  for (const e of [entry('alice', 'Planning'), entry('bob', 'Bugfix'), entry('carol', 'Review')]) {
    files[`entries/${e.login}/${e.start.slice(0, 7)}.json`] = [e]
  }
  return createMemoryAdapter(me, {
    store: new MemoryFileStore(files),
    collaborators: [alice, bob, carol],
    admins: ['alice'],
  })
}

describe('member filter', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )

  it('lets a team leader show only one member’s entries', async () => {
    await renderWithSession(<TrackerPage />, setup(alice))
    const picker = await screen.findByRole('button', { name: 'Show one member' })
    expect(await screen.findByText('Planning')).toBeTruthy()

    fireEvent.click(picker)
    fireEvent.click(await screen.findByRole('option', { name: 'bob' }))
    expect(await screen.findByText('Bugfix')).toBeTruthy()
    expect(screen.queryByText('Planning')).toBeNull()
    expect(screen.queryByText('Review')).toBeNull()
    expect(screen.getByRole('button', { name: 'Me' }).getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByRole('button', { name: 'Show one member: bob' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Everyone' }))
    expect(await screen.findByText('Review')).toBeTruthy()
    expect(screen.getByText('Planning')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Show one member' })).toBeTruthy()
  })

  it('offers the other members but not the viewer', async () => {
    await renderWithSession(<TrackerPage />, setup(alice))
    fireEvent.click(await screen.findByRole('button', { name: 'Show one member' }))
    await screen.findByRole('option', { name: 'carol' })
    const options = screen.getAllByRole('option')
    expect(options.map((o) => o.querySelector('.segment-name')?.textContent)).toEqual([
      'bob',
      'carol',
    ])
  })

  it('is hidden from editors and workers', async () => {
    for (const me of [carol, bob]) {
      const { unmount } = await renderWithSession(<TrackerPage />, setup(me))
      await screen.findByRole('heading', { name: 'Tracker' })
      await act(async () => {})
      expect(screen.queryByRole('button', { name: 'Show one member' })).toBeNull()
      unmount()
    }
  })
})

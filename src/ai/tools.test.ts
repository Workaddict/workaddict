import type { Member } from '../domain/types'
import { createMemoryAdapter, MemoryFileStore } from '../storage/memoryStore'
import type { Session } from './session'
import { getTimer, startTimer, stopTimer, toolErrorText } from './tools'

const alice: Member = { login: 'alice', avatarUrl: null }

async function session(): Promise<Session> {
  const store = new MemoryFileStore()
  const adapter = createMemoryAdapter(alice, {
    store,
    collaborators: [alice],
    admins: ['alice'],
  })
  await adapter.init()
  await adapter.updateWorkspace(
    (ws) => ({
      ...ws,
      projects: [{ id: 'p1', name: 'Website', color: '#4f46e5', archived: false }],
      tags: [{ id: 't1', name: 'dev', archived: false }],
    }),
    'seed',
  )
  return {
    adapter,
    me: alice,
    access: await adapter.getAccess(),
    zone: async () => 'Europe/Vienna',
  }
}

async function failure(p: Promise<unknown>): Promise<string> {
  try {
    await p
  } catch (e) {
    return toolErrorText(e)
  }
  throw new Error('expected a failure')
}

describe('timer tools', () => {
  it('starts a timer with project and tags, and stops it into an entry', async () => {
    const s = await session()
    const started = await startTimer(s, {
      description: ' Review ',
      projectId: 'p1',
      tagIds: ['t1'],
    })
    expect(started.stopped).toBeNull()
    expect(started.timer).toMatchObject({ description: 'Review', projectId: 'p1', tagIds: ['t1'] })
    expect(await getTimer(s)).toMatchObject({ id: started.timer.id })

    const end = new Date(Date.now() + 60 * 60_000).toISOString()
    const stopped = await stopTimer(s, { end })
    expect(stopped.saved).toMatchObject({ description: 'Review', project: 'Website' })
    expect(await getTimer(s)).toBeNull()
  })

  it('saves the running timer when a new one starts', async () => {
    const s = await session()
    await startTimer(s, { description: 'First' })
    const second = await startTimer(s, { description: 'Second' })
    expect(second.stopped).toMatchObject({ description: 'First' })
    expect(second.timer.description).toBe('Second')
  })

  it('stops with the current time when no end is given', async () => {
    const s = await session()
    await startTimer(s, { description: 'Now' })
    const res = await stopTimer(s, {})
    expect(res.saved).toMatchObject({ description: 'Now' })
  })

  it('reports when no timer is running', async () => {
    const s = await session()
    expect(await stopTimer(s, {})).toEqual({ saved: null, note: 'No timer is running.' })
  })

  it('refuses unknown projects and tags, and an end before the start', async () => {
    const s = await session()
    expect(await failure(startTimer(s, { projectId: 'nope' }))).toBe('no project with id nope')
    expect(await failure(startTimer(s, { tagIds: ['nope'] }))).toBe('no tag with id nope')
    await startTimer(s, {})
    expect(await failure(stopTimer(s, { end: '2000-01-01 10:00' }))).toBe(
      'end must be after the timer start',
    )
  })
})

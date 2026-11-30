import { vi } from 'vitest'
import type { Member } from '../domain/types'
import { createMemoryAdapter, MemoryFileStore } from '../storage/memoryStore'
import { checkArgs, createDispatcher, DEFAULT_CLIENT } from './dispatch'
import { TOOL_SPECS } from './schemas'
import type { Session } from './session'

const alice: Member = { login: 'alice', avatarUrl: null }
const bob: Member = { login: 'bob', avatarUrl: null }

async function setup(me: Member = alice) {
  const store = new MemoryFileStore()
  const opts = { store, collaborators: [alice, bob], admins: ['alice'] }
  const leader = createMemoryAdapter(alice, opts)
  await leader.init()
  await leader.setMarkAiEntries(true)
  const adapter = me === alice ? leader : createMemoryAdapter(me, opts)
  const session: Session = {
    adapter,
    me,
    access: await adapter.getAccess(),
    zone: async () => 'Europe/Vienna',
  }
  const writes: unknown[] = []
  const d = createDispatcher({ session: () => session, onWrite: (w) => writes.push(w) })
  return { d, store, writes }
}

const entry = (start: string, end: string) => ({ start, end, description: 'Work' })

describe('browser AI tool dispatcher', () => {
  it('runs a read tool and returns plain JSON', async () => {
    const { d, writes } = await setup()
    expect(await d.callTool('whoami')).toMatchObject({ login: 'alice', role: 'leader' })
    expect(writes).toEqual([])
  })

  it('rejects unknown tools with the list of tools', async () => {
    const { d } = await setup()
    await expect(d.callTool('delete_entries')).rejects.toThrow(/Unknown tool .*add_entries/)
  })

  it('checks arguments against the schema', async () => {
    const { d } = await setup()
    await expect(d.callTool('list_entries', { from: '2026-10-01' })).rejects.toThrow(
      'arguments.to is required',
    )
    await expect(d.callTool('add_entries', { entries: 'x' })).rejects.toThrow(
      'arguments.entries must be array, not string',
    )
    await expect(d.callTool('get_timer', { nope: 1 })).rejects.toThrow(
      'arguments.nope is not a known field',
    )
  })

  it('names the agent in commits and addedVia, and reports the write', async () => {
    const { d, store, writes } = await setup()
    const writeMany = vi.spyOn(store, 'writeMany')
    const res = (await d.callTool('add_entries', {
      client: 'Claude in Chrome',
      entries: [entry('2026-10-14 09:00', '2026-10-14 12:00')],
    })) as { saved: unknown[] }
    expect(res.saved).toHaveLength(1)
    expect(writeMany.mock.calls.at(-1)?.[1]).toMatch(/\(via Claude in Chrome\)$/)
    expect(writes).toEqual([
      expect.objectContaining({ tool: 'add_entries', client: 'Claude in Chrome' }),
    ])
  })

  it('falls back to browser-ai for a missing or invalid client name', async () => {
    const { d, writes } = await setup()
    await d.callTool('start_timer', { client: '<script>' })
    await d.callTool('stop_timer', {})
    expect(writes.map((w) => (w as { client: string }).client)).toEqual([
      DEFAULT_CLIENT,
      DEFAULT_CLIENT,
    ])
  })

  it('refuses overlaps without saving', async () => {
    const { d } = await setup()
    await d.callTool('add_entries', { entries: [entry('2026-10-14 09:00', '2026-10-14 12:00')] })
    const res = (await d.callTool('add_entries', {
      entries: [entry('2026-10-14 11:00', '2026-10-14 13:00')],
    })) as { saved: unknown[]; conflicts: unknown[] }
    expect(res.saved).toEqual([])
    expect(res.conflicts).toHaveLength(1)
  })

  it('says which role is needed when the role does not allow it', async () => {
    const { d } = await setup(bob)
    await expect(
      d.callTool('add_entries', {
        entries: [{ ...entry('2026-10-14 09:00', '2026-10-14 10:00'), login: 'alice' }],
      }),
    ).rejects.toThrow(/^Not allowed for your role/)
  })

  it('offers nothing destructive', () => {
    expect(TOOL_SPECS.map((t) => t.name).join(' ')).not.toMatch(
      /delete|remove|archive|discard|role|zone|setting/,
    )
  })

  it('checkArgs accepts null where the schema allows it', () => {
    expect(() =>
      checkArgs({ projectId: null }, TOOL_SPECS.find((t) => t.name === 'start_timer')!.inputSchema),
    ).not.toThrow()
  })
})

import type { Dispatcher } from './dispatch'
import { installPageApi, PAGE_API_VERSION, type PageApi } from './pageApi'
import { TOOL_NAMES } from './schemas'

function fakeDispatcher() {
  const calls: [string, unknown][] = []
  const d: Dispatcher = {
    callTool: async (name, args) => {
      calls.push([name, args])
      return { ok: name }
    },
  }
  return { d, calls }
}

const api = () => (window as unknown as { workaddict?: PageApi }).workaddict

describe('window.workaddict', () => {
  it('installs, calls through the dispatcher and is removed again', async () => {
    const { d, calls } = fakeDispatcher()
    const remove = installPageApi(window, d)
    expect(api()?.version).toBe(PAGE_API_VERSION)
    expect(await api()?.add_entries({ entries: [] })).toEqual({ ok: 'add_entries' })
    expect(calls).toEqual([['add_entries', { entries: [] }]])
    remove()
    expect(api()).toBeUndefined()
  })

  it('describes every tool and cannot be changed by the page', () => {
    const remove = installPageApi(window, fakeDispatcher().d)
    const described = api()!.describe()
    expect(described.tools.map((t) => t.name)).toEqual(TOOL_NAMES)
    expect(described.about).toMatch(/beta/)
    expect(Object.isFrozen(api())).toBe(true)
    // A copy: changing it leaves the next describe() untouched.
    described.tools[0]!.inputSchema.type = 'string'
    expect(api()!.describe().tools[0]!.inputSchema.type).toBe('object')
    remove()
  })

  it('leaves a newer installation alone when an old remover runs', () => {
    const removeOld = installPageApi(window, fakeDispatcher().d)
    const removeNew = installPageApi(window, fakeDispatcher().d)
    removeOld()
    expect(api()).toBeDefined()
    removeNew()
    expect(api()).toBeUndefined()
  })
})

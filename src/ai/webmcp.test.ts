import type { Dispatcher } from './dispatch'
import { TOOL_SPECS } from './schemas'
import { findModelContext, registerWebMcpTools, type ModelContext } from './webmcp'

type Registered = Parameters<ModelContext['registerTool']>

function fakeContext() {
  const tools = new Map<string, Registered>()
  const ctx: ModelContext = {
    registerTool: async (tool, options) => {
      tools.set(tool.name, [tool, options])
      options?.signal?.addEventListener('abort', () => tools.delete(tool.name))
    },
  }
  return { ctx, tools }
}

const dispatcher: Dispatcher = {
  callTool: async (name, args) => ({ name, args }),
}

describe('WebMCP registration', () => {
  it('registers every tool with the page API names and schemas, and unregisters them', async () => {
    const { ctx, tools } = fakeContext()
    const unregister = registerWebMcpTools(dispatcher, ctx)
    await Promise.resolve()
    expect([...tools.keys()]).toEqual(TOOL_SPECS.map((t) => t.name))
    for (const spec of TOOL_SPECS) {
      const [tool] = tools.get(spec.name)!
      expect(tool.inputSchema).toEqual(spec.inputSchema)
      expect(tool.annotations.readOnlyHint).toBe(spec.readOnly)
      expect(tool.annotations.consequentialHint).toBe(!spec.readOnly)
    }
    unregister()
    expect(tools.size).toBe(0)
  })

  it('returns the dispatcher result as JSON text', async () => {
    const { ctx, tools } = fakeContext()
    registerWebMcpTools(dispatcher, ctx)
    const [tool] = tools.get('get_timer')!
    expect(JSON.parse(await tool.execute(undefined))).toEqual({ name: 'get_timer', args: {} })
  })

  it('unregisters by name on builds that expect it', () => {
    const names: string[] = []
    const ctx: ModelContext = {
      registerTool: () => undefined,
      unregisterTool: (n) => void names.push(n),
    }
    registerWebMcpTools(dispatcher, ctx)()
    expect(names).toEqual(TOOL_SPECS.map((t) => t.name))
  })

  it('does nothing without a model context or when the browser refuses a tool', () => {
    expect(findModelContext({}, {})).toBeNull()
    expect(() => registerWebMcpTools(dispatcher, null)()).not.toThrow()
    const refusing: ModelContext = {
      registerTool: () => {
        throw new Error('refused')
      },
    }
    expect(() => registerWebMcpTools(dispatcher, refusing)()).not.toThrow()
  })

  it('finds document.modelContext first, then navigator.modelContext', () => {
    const a = { registerTool: () => {} }
    const b = { registerTool: () => {} }
    expect(findModelContext({ modelContext: a }, { modelContext: b })).toBe(a)
    expect(findModelContext({}, { modelContext: b })).toBe(b)
    expect(findModelContext({ modelContext: {} }, {})).toBeNull()
  })
})

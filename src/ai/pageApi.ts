import type { Dispatcher } from './dispatch'
import { TOOL_SPECS, type BrowserToolName, type ToolSpec } from './schemas'

/** Version of the `window.workaddict` API shape (not the app version). */
export const PAGE_API_VERSION = '1-beta'

export const PAGE_API_KEY = 'workaddict'

type ToolFns = Record<BrowserToolName, (args?: Record<string, unknown>) => Promise<unknown>>

export interface PageApi extends ToolFns {
  readonly version: string
  readonly beta: true
  describe(): {
    about: string
    tools: Pick<ToolSpec, 'name' | 'description' | 'inputSchema'>[]
  }
}

const ABOUT =
  'Workaddict browser AI tools (beta). Call the functions on window.workaddict instead of clicking the UI, each with one object argument, e.g. await window.workaddict.add_entries({ client: "Claude in Chrome", entries: [...] }). Pass your agent name as "client". Show entries to the user before writing them. Results are JSON; failures reject with a readable message.'

export function buildPageApi(d: Dispatcher): PageApi {
  const fns = Object.fromEntries(
    TOOL_SPECS.map((t) => [t.name, (args?: Record<string, unknown>) => d.callTool(t.name, args)]),
  ) as ToolFns
  return Object.freeze({
    ...fns,
    version: PAGE_API_VERSION,
    beta: true as const,
    describe: () => ({
      about: ABOUT,
      tools: TOOL_SPECS.map(({ name, description, inputSchema }) => ({
        name,
        description,
        // A copy, so a caller can't change the specs the dispatcher checks against.
        inputSchema: structuredClone(inputSchema),
      })),
    }),
  })
}

/** Puts the API on `target` (the page's window); the returned function removes it again. */
export function installPageApi(target: object, d: Dispatcher): () => void {
  const api = buildPageApi(d)
  Object.defineProperty(target, PAGE_API_KEY, {
    value: api,
    configurable: true,
    enumerable: false,
    writable: false,
  })
  return () => {
    if ((target as Record<string, unknown>)[PAGE_API_KEY] === api) {
      delete (target as Record<string, unknown>)[PAGE_API_KEY]
    }
  }
}

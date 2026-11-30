import { isAiClientName } from '../domain/aiClient'
import type { RepoAdapter } from '../storage/repoAdapter'
import { TOOL_SPECS, type BrowserToolName, type JsonSchema } from './schemas'
import type { Session } from './session'
import {
  addEntries,
  getTimer,
  listEntries,
  listProjects,
  listTags,
  startTimer,
  stopTimer,
  ToolError,
  toolErrorText,
  whoami,
} from './tools'

/** Client name when the agent names none (or an invalid one). */
export const DEFAULT_CLIENT = 'browser-ai'

/** What a write changed, for the app's live update and notice. */
export interface ToolWrite {
  tool: BrowserToolName
  client: string
  result: unknown
}

export interface DispatcherOptions {
  /** The open session as it is now (role and zone can change while the page is open). */
  session(): Session
  onWrite?(write: ToolWrite): void
}

type Args = Record<string, unknown>

const RUN: Record<BrowserToolName, (s: Session, a: never) => Promise<unknown>> = {
  whoami: (s) => whoami(s),
  list_projects: listProjects,
  list_tags: listTags,
  list_entries: listEntries,
  get_timer: (s) => getTimer(s),
  add_entries: addEntries,
  start_timer: startTimer,
  stop_timer: stopTimer,
}

const SPECS = new Map(TOOL_SPECS.map((t) => [t.name, t]))

function typeOf(v: unknown): string {
  if (v === null) return 'null'
  if (Array.isArray(v)) return 'array'
  return typeof v
}

/** Checks `value` against the small JSON Schema subset the tool specs use. */
export function checkArgs(value: unknown, schema: JsonSchema, at = 'arguments'): void {
  const types = schema.type === undefined ? [] : [schema.type].flat()
  const actual = typeOf(value)
  if (types.length && !types.includes(actual)) {
    throw new ToolError(`${at} must be ${types.join(' or ')}, not ${actual}`)
  }
  if (actual === 'array') {
    const list = value as unknown[]
    if (schema.minItems !== undefined && list.length < schema.minItems) {
      throw new ToolError(`${at} needs at least ${schema.minItems} item(s)`)
    }
    if (schema.maxItems !== undefined && list.length > schema.maxItems) {
      throw new ToolError(`${at} allows at most ${schema.maxItems} items`)
    }
    if (schema.items) list.forEach((v, i) => checkArgs(v, schema.items!, `${at}[${i}]`))
  }
  if (actual === 'object' && schema.properties) {
    const obj = value as Args
    for (const key of schema.required ?? []) {
      if (obj[key] === undefined) throw new ToolError(`${at}.${key} is required`)
    }
    for (const [key, v] of Object.entries(obj)) {
      const prop = schema.properties[key]
      if (!prop) {
        if (schema.additionalProperties === false) {
          throw new ToolError(`${at}.${key} is not a known field`)
        }
        continue
      }
      if (v !== undefined) checkArgs(v, prop, `${at}.${key}`)
    }
  }
}

/**
 * Runs browser AI tools against the open session. Every failure becomes an Error with a readable
 * message (no internals, never the token).
 */
export function createDispatcher(opts: DispatcherOptions) {
  // One client-named adapter per agent name, rebuilt when the session's adapter changes.
  let base: RepoAdapter | null = null
  const byClient = new Map<string, RepoAdapter>()
  const adapterFor = (adapter: RepoAdapter, client: string) => {
    if (adapter !== base) {
      base = adapter
      byClient.clear()
    }
    let a = byClient.get(client)
    if (!a) byClient.set(client, (a = adapter.withClient(client)))
    return a
  }

  async function callTool(name: string, input: unknown = {}): Promise<unknown> {
    try {
      const spec = SPECS.get(name as BrowserToolName)
      if (!spec) {
        throw new ToolError(`Unknown tool "${name}". Tools: ${[...SPECS.keys()].join(', ')}`)
      }
      checkArgs(input ?? {}, spec.inputSchema)
      const { client: rawClient, ...args } = (input ?? {}) as Args
      const client =
        isAiClientName(rawClient) && rawClient.trim() ? rawClient.trim() : DEFAULT_CLIENT
      const s = opts.session()
      const session: Session = { ...s, adapter: adapterFor(s.adapter, client) }
      const result = await RUN[spec.name](session, args as never)
      // Plain JSON only, so nothing internal leaks through object references.
      const plain: unknown = result === undefined ? null : JSON.parse(JSON.stringify(result))
      if (!spec.readOnly) opts.onWrite?.({ tool: spec.name, client, result: plain })
      return plain
    } catch (e) {
      // No `cause` on purpose: the agent gets the readable message only, never internals.
      // eslint-disable-next-line preserve-caught-error
      throw new Error(toolErrorText(e))
    }
  }

  return { callTool }
}

export type Dispatcher = ReturnType<typeof createDispatcher>

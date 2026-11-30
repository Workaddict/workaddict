import type { Dispatcher } from './dispatch'
import { TOOL_SPECS, type BrowserToolName } from './schemas'

/**
 * WebMCP (origin trial, the API is still changing): the browser's model context, where a page
 * registers tools for agents. Everything about its shape lives in this file.
 * https://developer.chrome.com/docs/ai/webmcp/imperative-api
 */
interface WebMcpTool {
  name: string
  description: string
  inputSchema: object
  annotations: { readOnlyHint: boolean; consequentialHint: boolean; untrustedContentHint: boolean }
  execute(input: Record<string, unknown> | undefined): Promise<string>
}

export interface ModelContext {
  registerTool(tool: WebMcpTool, options?: { signal?: AbortSignal }): unknown
  /** Earlier builds unregistered by name instead of by signal. */
  unregisterTool?(name: string): unknown
}

/** Results that carry text written by team members (descriptions, names): untrusted for agents. */
const MEMBER_TEXT: ReadonlySet<BrowserToolName> = new Set([
  'list_projects',
  'list_tags',
  'list_entries',
  'get_timer',
  'add_entries',
  'start_timer',
  'stop_timer',
])

/** `document.modelContext` per the current docs; `navigator.modelContext` in earlier previews. */
export function findModelContext(
  doc: object = document,
  nav: object = navigator,
): ModelContext | null {
  const candidate =
    (doc as { modelContext?: unknown }).modelContext ??
    (nav as { modelContext?: unknown }).modelContext
  return candidate && typeof (candidate as ModelContext).registerTool === 'function'
    ? (candidate as ModelContext)
    : null
}

/**
 * Registers the browser AI tools in the model context, if there is one. Returns a function that
 * unregisters them. Without WebMCP, or when the browser refuses a tool, it does nothing.
 */
export function registerWebMcpTools(d: Dispatcher, ctx = findModelContext()): () => void {
  if (!ctx) return () => {}
  const controller = new AbortController()
  for (const spec of TOOL_SPECS) {
    const tool: WebMcpTool = {
      name: spec.name,
      description: `Workaddict (beta): ${spec.description}`,
      inputSchema: structuredClone(spec.inputSchema),
      annotations: {
        readOnlyHint: spec.readOnly,
        consequentialHint: !spec.readOnly,
        untrustedContentHint: MEMBER_TEXT.has(spec.name),
      },
      // Plain text results, as in the docs' examples; failures reject with a readable message.
      execute: async (input) => JSON.stringify(await d.callTool(spec.name, input ?? {})),
    }
    try {
      void Promise.resolve(ctx.registerTool(tool, { signal: controller.signal })).catch(() => {})
    } catch {
      // A browser that refuses a tool (e.g. a changed API) must not break the app.
    }
  }
  return () => {
    controller.abort()
    if (ctx.unregisterTool) {
      for (const spec of TOOL_SPECS) {
        try {
          void Promise.resolve(ctx.unregisterTool(spec.name)).catch(() => {})
        } catch {
          // already gone
        }
      }
    }
  }
}

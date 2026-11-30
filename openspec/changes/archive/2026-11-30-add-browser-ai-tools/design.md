# Design

## Context

- The `workaddict-mcp` tools (`mcp/src/tools.ts`) are already browser-safe. They import only `src/domain/*` and `src/storage/errors` and work on a `Session { adapter: RepoAdapter, me, access, zone() }`. Only `mcp/src/activity.ts` (`fs`) and `connect.ts` (Node fetch, env config) are Node-specific.
- The app's session adapter is a `RepoAdapter` in both modes: `createGitHubAdapter`, and `createDemoAdapter` through `createMemoryAdapter`. `RepoAdapter` already supports a `client` option. With it, every commit gets `(via <client>)`, and `addedVia` is set while `markAiEntries` is on.
- React Query owns UI data (`src/features/data/hooks.ts`, query `keys`). Timer start/stop have their own hooks with device bookkeeping (`recordTimerStart`, `timerDeviceKey`).
- The CSP is strict: `script-src 'self'`, `require-trusted-types-for 'script'`, `trusted-types 'none'`. Agents run their own code through the extension, not through page scripts, so the CSP doesn't change.
- Claude in Chrome reads pages (accessibility tree and text) and runs JavaScript in the tab. Whether it consumes WebMCP tools is unknown, so the page API is the main path for it.

## Goals / Non-Goals

**Goals:**

- One tool implementation shared by the MCP server and the app, so behavior can't drift apart.
- Zero setup beyond a Settings toggle. Works in demo mode, so people can try it risk-free.
- Agent writes look and feel like user writes: the same caches, a live UI and notices.

**Non-Goals:**

- No `claude_code_activity`, `create_projects`, `link_repos` or `list_members` in the browser for now. The scope is logging time. Project setup stays in the app UI or the MCP server.
- No custom protocol for agents outside the page (no localhost bridge, no extension of our own).
- No WebMCP polyfill and no origin-trial dependency for the core feature.

## Decisions

### 1. Move the tool core to `src/ai/`

`mcp/src/tools.ts` → `src/ai/tools.ts` (pure logic, plus the new `startTimer` and `stopTimer`). The `Session` type moves to `src/ai/session.ts`. `mcp/` re-imports both. The tool schemas are defined once in `src/ai/schemas.ts` as JSON Schema with descriptions. The MCP server keeps its zod schemas for the SDK, but a test asserts that both describe the same fields.

*Alternative:* copy the tools into the app. Rejected because the two copies would drift and the overlap and permission rules would be duplicated.

*Why not zod in the app bundle:* zod would add bundle weight to every user for a beta, opt-in feature. The browser path validates with the same domain checks the tools already run (they throw `ToolError`).

### 2. Write through a client-named adapter that shares the store

Add `RepoAdapter.withClient(name): RepoAdapter`. It returns an adapter over the same `FileStore` (and blob cache) and identity, with `client` set. Reads and the tree cache are shared, so the agent sees the same data as the UI, and there is no second sign-in.

*Alternative:* pass `client` per call through every adapter method. Rejected as too invasive.

### 3. Client name

Each tool takes an optional `client` string. It is validated with the same pattern as `aiClientLabel` (`CLIENT`) and falls back to `browser-ai`. The adapter is cached per client name for the session.

### 4. Mount point and lifecycle

A component `<BrowserAiTools />` renders inside the signed-in layout, under the query client and the session provider. It is active only when the pref `browserAiTools === 'on'`. On mount it builds the `Session` from `useSessionData()` (adapter, user), the current access and the effective zone, then installs both exposures. On unmount (sign-out, profile switch, toggle off) it removes them. That gives the opt-in and session requirements for free.

```
 Layout (signed in)
   └─ <BrowserAiTools/>  (pref on?)
        ├─ session = { adapter.withClient(c), me, access, zone }
        ├─ window.workaddict = { version, describe, whoami, …, stop_timer }
        ├─ modelContext?.registerTool(...)  ×8   (feature-detected)
        └─ after a write: queryClient.invalidateQueries(keys.*) + toast
```

### 5. Two exposures, one dispatcher

`callTool(name, args)` → validate the client → run the core tool → return JSON, or throw `Error(toolErrorText(e))`. `window.workaddict.<name>` and every WebMCP `execute` call this dispatcher. WebMCP access is feature-detected through `document.modelContext ?? navigator.modelContext`, because the docs and builds still differ. Registration goes through a small adapter, so an API rename touches one file.

`window.workaddict` is a frozen object defined with `Object.defineProperty`, `configurable: true`, so it can be removed again.

### 6. Timer tools reuse the app's timer semantics

`start_timer` and `stop_timer` call the adapter's `startTimer` and `stopTimer`, and do the same device bookkeeping as `useStartTimer`, so "stop on close" and the "previous timer stopped" notice behave the same. Extract the shared part of the hook into a plain function that both use.

### 7. Discovery

- Settings has "Copy prompt for Claude" (en/de). It tells the agent to use the open Workaddict tab, call `window.workaddict.describe()` and not click. This is the reliable path because the user hands it to Claude Code.
- When enabled, the page has a visually hidden but accessible note ("This page offers AI tools: call window.workaddict.describe()"). Agents that read the accessibility tree find it without the prompt.

### 8. Pref storage

Add `browserAiTools: ['off', 'on']` to `PREFS` in `src/prefs.ts`. The first value is the default, so it is off. It is stored per browser by design, because enabling an AI on one laptop shouldn't enable it on every device.

## Risks / Trade-offs

- [Claude in Chrome runs JS in an isolated world and can't see `window.workaddict`] → **Resolved by the spike (2026-11-30, workaddict.me with the production CSP):** Claude in Chrome's `javascript_tool` runs in the page's **main world**. It sees React's `__reactFiber$…` expandos on DOM nodes, which isolated worlds can't see. The CSP (`script-src 'self'`, Trusted Types) doesn't block it, top-level `await` returns async results, and a global set in one call is visible in the next. So `window.workaddict` is reachable as is, and no DOM bridge is needed.
- [Another extension or a compromised script uses the tools] → Same-origin scripts can already reach the session. The feature lowers the bar for other extensions. Mitigations: off by default and per device, no destructive tools, a visible header chip, a notice on every write, and AI marking in the commits.
- [Prompt injection through entry descriptions in `list_entries` results] → The results are data. The help topic tells users to review what an agent proposes. Writes are limited to adding entries and timers, and they are reversible in git and in the UI.
- [The WebMCP API changes or the origin trial ends] → Feature-detected and isolated in one adapter file. The page API doesn't depend on it.
- [Behavior drifts between MCP and the browser] → Shared core and a schema parity test.
- [Bundle size] → The tools module is loaded lazily (`import()`) only when the pref is on.

## Migration Plan

No data migration. It ships as Beta, off by default. Rollback means removing `<BrowserAiTools/>` from the layout. The shared `src/ai/` core stays harmless for `mcp/`.

## Open Questions

- Whether Claude in Chrome will consume WebMCP tools natively. It doesn't change this design (the page API stays), only how prominent the prompt needs to be.

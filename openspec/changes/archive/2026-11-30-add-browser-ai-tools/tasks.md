# Tasks

## 1. Spike: how Claude in Chrome reaches the page

- [x] 1.1 In a dev build, set a test function on `window` and ask Claude Code (Claude in Chrome) to call it through its JavaScript tool, with the app's CSP active. Record in design.md whether it runs in the main world, whether the CSP blocks it, and whether async results come back. Verify: a note in design.md, Risks section.
- [x] 1.2 If the main world is not reachable, decide on the CustomEvent DOM bridge (design.md, Risks) and update the spec's Page API requirement. Verify: `openspec validate add-browser-ai-tools` passes.

## 2. Shared tool core

- [x] 2.1 Move `mcp/src/tools.ts` and the `Session` type to `src/ai/tools.ts` and `src/ai/session.ts`, and update the `mcp/` imports. Verify: `npm test` (including mcp tests) and `npm run typecheck -w mcp` pass unchanged.
- [x] 2.2 Add `src/ai/schemas.ts` (JSON Schema plus descriptions for the 8 browser tools) and a test asserting the fields match the MCP server's zod schemas for the shared tools. Verify: the parity test passes and fails when a field is removed.
- [x] 2.3 Add `RepoAdapter.withClient(name)`, sharing the store and identity, with tests: commits end with `(via name)`, `addedVia` is set when `markAiEntries` is on, and reads hit the shared cache. Verify: repoAdapter tests pass.
- [x] 2.4 Add `startTimer` and `stopTimer` to `src/ai/tools.ts` (same project, tag and issue checks as `add_entries`). The device bookkeeping is a single `recordTimerStart` call, so the app layer (4.2) calls it after `start_timer` and nothing needs extracting from the hooks. Verify: `src/ai/tools.test.ts` covers starting (with the previous timer saved), stopping (with and without an end time), no running timer and refusals.

## 3. Dispatcher and exposures

- [x] 3.1 Add `src/ai/dispatch.ts` (`callTool`, client name validation with fallback to `browser-ai`, readable errors without stacks or tokens). Verify: unit tests for an unknown tool, a role refusal, an invalid client name and an overlap refusal.
- [x] 3.2 Add the page API installer and remover for `window.workaddict` (frozen, `version`, `describe()`, one function per tool). Verify: a test that install → call → remove leaves `window.workaddict` undefined.
- [x] 3.3 Add a WebMCP adapter: feature-detect `document.modelContext ?? navigator.modelContext`, register and unregister the 8 tools through the dispatcher, and skip silently when it is missing. Verify: tests with a fake model context (registered names and schemas match `describe()`) and with none (no error).

## 4. App integration

- [x] 4.1 Add the pref `browserAiTools: ['off', 'on']` to `src/prefs.ts`. Verify: prefs test covers the default `off`.
- [x] 4.2 Add the `<BrowserAiTools/>` component in the signed-in layout. It loads lazily when the pref is on, builds the session (adapter.withClient, user, access, zone), installs and removes on mount and unmount, invalidates the relevant query keys after writes and shows a notice ("<client> added 2 entries"). Verify: a component test (pref on → API present, sign-out → removed, add_entries → list query invalidated and toast shown) and a manual check in demo mode.
- [x] 4.3 Add the visually hidden discovery note while enabled. Verify: a test finds it by accessible text only when the pref is on.
- [x] 4.4 Add a header chip "Beta: AI tools on" that links to Settings. Verify: a test shows the chip only when the pref is on with a session.

## 5. Settings, help, docs (Beta)

- [x] 5.1 In `AiSection`, add the per-browser toggle labelled Beta and "Copy prompt for Claude" (en/de strings in `src/i18n/en.ts` and `de.ts`). Verify: AiSection tests for toggling and copy-with-toast pass, and `de.test.ts` passes (keys complete).
- [x] 5.2 Add the help topic "AI agents in the browser (Beta)" (`help.en.ts` / `help.de.ts`, topics): what it does, how to enable it, the prompt, the limits (no deletes), the security note and reviewing agent writes. Link it from the toggle's HelpButton. Verify: `help.test.ts` passes and the topic is searchable.
- [x] 5.3 Add a README section "Browser AI tools (Beta)" next to the MCP section, explaining when to use which. Verify: the README renders and its links resolve.

## 6. End-to-end check

- [x] 6.1 Manual run in demo mode with Claude Code and Claude in Chrome: enable it, paste the prompt, ask to "log 9–12 on Website and start a timer for review". Confirm no UI clicks, the entries show live, the notices appear and the chip is visible. Verify: a short note of the result in the change folder.

## Workflow follow-up

- Not run before archive (the user chose to push and archive without it): The same run signed in to a real data repo: the commit messages end with `(via <client>)` and the overlap refusal works. Verify: check the commit messages in the data repo history.

- Commit with conventional commits (`feat:` → minor release). No Claude co-author lines.
- Archive the change after 6.x passes.

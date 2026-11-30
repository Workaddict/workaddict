# Proposal

## Why

Logging time through an AI assistant today needs the `workaddict-mcp` server: a GitHub token, an MCP config and Node. That suits developers but not most team members. Anyone who has Workaddict open in Chrome is already signed in, so an agent driving their browser (Claude Code with the Claude in Chrome extension) could log time straight away. The only problem is that it has to click through the UI, which is slow and breaks easily. Browsers are starting to support pages that offer tools to agents (WebMCP, in a Chrome origin trial since 2026), so now is a good time to offer the same tools inside the app, as a beta.

## What Changes

- New **browser AI tools (beta)**: while the app is open and signed in (or in demo mode), it offers functions an agent can call instead of clicking: `whoami`, `list_projects`, `list_tags`, `list_entries`, `get_timer`, `add_entries`, `start_timer`, `stop_timer`.
- The tools are available two ways:
  - a stable page API `window.workaddict`, which Claude in Chrome can call today through its JavaScript tool;
  - WebMCP tool registration, only where the browser supports it (feature-detected, no polyfill).
- The tools reuse the same logic, validation, permissions and overlap checks as the MCP server, against the app's current session. No extra token is needed.
- There are no destructive tools: nothing deletes or archives data, changes roles or changes the team time zone.
- Every write is marked as AI-made. The commit ends with `(via <client>)`, and `addedVia` is set while the team marks AI entries, as with the MCP server. The UI updates live and shows a notice for each AI write.
- **Opt-in per browser**: a new Settings toggle "Let AI agents in this browser use Workaddict (Beta)" is off by default. While it is on, a "Beta: AI tools on" chip shows in the header.
- Settings gives a ready-made prompt to copy into Claude Code ("open Workaddict in Chrome and use its AI tools to …").
- Help and README get a short Beta section explaining how to use it and what it can't do.

## Capabilities

### New Capabilities

- `browser-ai-tools`: AI agent tools that the open web app offers (page API and WebMCP), with opt-in, the tool set, permission and overlap rules, AI marking, live UI feedback and beta labelling.

### Modified Capabilities

None. The `mcp-server` behavior stays the same. Only its internals move so the app can share them.

## Impact

- **Code:** the tool logic in `mcp/src/tools.ts` moves to `src/` so the app and `mcp/` share it. New app module for registration and the page API. `RepoAdapter` gets a way to write as a named client over the existing store. New Settings row, header chip, i18n strings (en/de), a help topic and a README section.
- **Security:** an agent or extension with access to the page can read and add data as the signed-in user while the toggle is on. Mitigations: off by default, per device, no destructive tools, a visible chip and write notices. CSP stays unchanged.
- **Dependencies:** none new. WebMCP is used only if the browser offers it.
- **Compatibility:** no data format change. `addedVia` and the commit suffix already exist.

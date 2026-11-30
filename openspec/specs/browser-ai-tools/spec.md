# browser-ai-tools Specification

## Purpose
Lets an AI agent that controls the user's browser read and log time in the open Workaddict app by calling tools instead of clicking the UI, using the user's existing sign-in. Beta.

## Requirements

### Requirement: Opt-in per browser

The app SHALL offer the browser AI tools only after the user turns them on in Settings. The setting SHALL be stored per browser, SHALL be off by default and SHALL take effect without a reload. While it is off, the page SHALL expose no tool API and SHALL register no tools.

#### Scenario: Off by default

- **WHEN** a user signs in on a browser that has never turned the setting on
- **THEN** `window.workaddict` is undefined and no WebMCP tools are registered

#### Scenario: Turning it on

- **WHEN** the user turns on "Let AI agents in this browser use Workaddict (Beta)" in Settings
- **THEN** the tools become available on the open page without a reload

#### Scenario: Turning it off

- **WHEN** the user turns the setting off
- **THEN** `window.workaddict` is removed and registered WebMCP tools are unregistered

### Requirement: Available only with a session

The tools SHALL be available only while a session is open, either a GitHub sign-in or demo mode. They SHALL act as the signed-in user with that user's role. On signing out or switching profile, the tools SHALL stop acting for the previous session.

#### Scenario: Signed out

- **WHEN** the setting is on and the user signs out
- **THEN** the tools are unavailable until a session is open again

#### Scenario: Demo mode

- **WHEN** the setting is on in demo mode and an agent calls `add_entries`
- **THEN** the entries are added to the in-memory demo data and nothing is sent to GitHub

### Requirement: Page API

While the tools are enabled, the page SHALL expose `window.workaddict` with one async function per tool, taking one object argument. It SHALL also expose `describe()`, which returns every tool's name, description and JSON Schema input, and a `version`. Results SHALL be plain JSON values. A failure SHALL reject with an Error whose message is readable and contains no token or stack trace.

#### Scenario: Discovering tools

- **WHEN** an agent calls `window.workaddict.describe()`
- **THEN** it receives the list of tools with names, descriptions and input schemas

#### Scenario: Readable failure

- **WHEN** a worker calls a tool in a way their role does not allow
- **THEN** the call rejects with a message saying which role is needed

### Requirement: WebMCP registration

When the browser provides the WebMCP model context API, the app SHALL register the same tools there, with the same names, descriptions and schemas as the page API. When the API is missing, the app SHALL skip registration without errors. The page API SHALL be offered either way.

#### Scenario: Browser without WebMCP

- **WHEN** the setting is on in a browser without the model context API
- **THEN** `window.workaddict` is available and no error is logged

#### Scenario: Browser with WebMCP

- **WHEN** the setting is on in a browser with the model context API
- **THEN** each tool is registered there and calling it gives the same result as the page API

### Requirement: Tool set

The tools SHALL be `whoami`, `list_projects`, `list_tags`, `list_entries`, `get_timer`, `add_entries`, `start_timer` and `stop_timer`. The read tools and `add_entries` SHALL behave as the MCP server's tools of the same name, including time input formats, issue normalization and the overlap refusal unless `allowOverlap` is true. `start_timer` SHALL take an optional description, project, tags and issue. `stop_timer` SHALL take an optional end time.

#### Scenario: Overlap refused

- **WHEN** an agent calls `add_entries` with an entry that overlaps one of the user's existing entries
- **THEN** nothing is saved and the result lists the conflicts

#### Scenario: Start and stop a timer

- **WHEN** an agent calls `start_timer` with a project and then `stop_timer`
- **THEN** the timer starts and stops as with the timer buttons, and the stopped timer is saved as an entry

### Requirement: No destructive tools

The browser AI tools SHALL NOT delete or archive entries, projects, tags or timers. They SHALL NOT discard a running timer without saving it, change roles or change team settings.

#### Scenario: Tool list has no delete

- **WHEN** an agent calls `describe()`
- **THEN** no tool in the list deletes, archives, discards or changes roles or settings

### Requirement: Writes are marked as AI

Every commit made through the browser AI tools SHALL end with `(via <client>)`. `<client>` is the agent name passed with the call if it matches the allowed client name format, otherwise `browser-ai`. While the team marks AI entries, new entries SHALL record the same name in `addedVia`.

#### Scenario: Agent names itself

- **WHEN** an agent calls `add_entries` with `client: "Claude in Chrome"`
- **THEN** the commit message ends with `(via Claude in Chrome)`

#### Scenario: Invalid client name

- **WHEN** the client name contains characters outside the allowed format
- **THEN** the write uses `browser-ai` as the client name

### Requirement: Live UI feedback

After a tool writes data, the app SHALL show the change without a reload and SHALL show a notice naming the client and what changed, for example "Claude in Chrome added 2 entries".

#### Scenario: Entry appears

- **WHEN** an agent adds an entry for today through the tools
- **THEN** the entry list shows it without a reload, along with a notice

### Requirement: Beta labelling

The Settings toggle, the help topic and the README section SHALL label the feature as Beta. While the tools are enabled, the app header SHALL show a "Beta: AI tools on" chip that links to the setting.

#### Scenario: Chip while enabled

- **WHEN** the setting is on and a session is open
- **THEN** the header shows the Beta AI tools chip, and clicking it opens the setting

### Requirement: Ready-made prompt

The Settings section SHALL offer a copyable prompt in the current UI language. The prompt tells an agent to use the open Workaddict tab and its `window.workaddict` tools, starting with `describe()`, instead of clicking.

#### Scenario: Copy prompt

- **WHEN** the user clicks "Copy prompt for Claude"
- **THEN** the prompt is copied to the clipboard and a confirmation is shown

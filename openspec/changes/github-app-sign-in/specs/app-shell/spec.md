## MODIFIED Requirements

### Requirement: Content Security Policy
The system SHALL ship a Content Security Policy that restricts scripts to the app's own origin and network connections to the GitHub API, the Workaddict login helper (`https://workaddict-login.b-lehner1.workers.dev`) and Clockify's API hosts (`*.clockify.me`). The policy SHALL require Trusted Types for script sinks (`require-trusted-types-for 'script'`) and SHALL allow no Trusted Types policies except ones a bundled library is shown to need, each named explicitly. The policy SHALL NOT allow inline styles unless a bundled library is shown to need them, and the build configuration SHALL name that library.

#### Scenario: Blocked foreign request
- **WHEN** any code attempts to send a request to a host other than `api.github.com`, `workaddict-login.b-lehner1.workers.dev` or a `clockify.me` subdomain
- **THEN** the browser blocks the request

#### Scenario: Clockify import request
- **WHEN** the Clockify import sends a request to `https://api.clockify.me`
- **THEN** the browser allows the request

#### Scenario: Injected HTML string
- **WHEN** any code in the production build assigns a plain string to `innerHTML` or a script's `src`
- **THEN** the browser blocks the assignment

#### Scenario: App works under the policy
- **WHEN** a user opens every page, exports PDF and Excel, and runs the Clockify import in the production build
- **THEN** the browser console shows no CSP or Trusted Types violations

#### Scenario: GitHub sign-in under the policy
- **WHEN** a user signs in with GitHub in the production build
- **THEN** the request to `https://workaddict-login.b-lehner1.workers.dev/token` is allowed and the console shows no CSP violation

### Requirement: Security policy
The repository SHALL contain a `SECURITY.md` that explains how to report a vulnerability privately, which version is supported, and the app's threat model (tokens held in browser storage, encrypted in the workspace vault or tab-only, what the device key, the optional password and the export file's password protect against and that they do not protect against script running in the app, against someone using the same browser profile when no password is set, or against a weak password, the Workaddict GitHub App's permissions and that its user tokens do not expire, what the login helper sees and does not store, that the personal token path does not use it, roles enforced by the app only, what the Content Security Policy and frame protection cover). The README SHALL link to it from a security section.

#### Scenario: Researcher finds a vulnerability
- **WHEN** someone opens the repository's security policy
- **THEN** they find a private reporting channel and do not need to open a public issue

#### Scenario: Vault threat model
- **WHEN** someone reads the threat model
- **THEN** it states that saved tokens are encrypted at rest with a non-extractable device key or with the user's optional password, that exports are encrypted with a file password, that without a password anyone using the same browser profile can open the workspaces, that an unlocked app holds tokens in memory, and that XSS protection relies on the Content Security Policy

#### Scenario: Login helper threat model
- **WHEN** someone reads the threat model
- **THEN** it states that the login helper sees the authorization code and the resulting token once in transit, stores and logs neither, is open source in this repository, and is not used by personal-token sign-ins or by already signed-in sessions

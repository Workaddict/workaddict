# Tasks

## 1. Prerequisites and spike

- [x] 1.1 Confirm `simplify-sign-in` is implemented and archived (`#/login`, device-key vault); verify with `openspec list` and that `#/login` exists in `src/app/App.tsx`
- [x] 1.2 Register the Workaddict GitHub App by hand (Contents RW, Metadata R, user token expiry off, "Request user authorization during installation" on, callback URLs per design D4; Setup URL is disabled by GitHub); record client ID and slug; verify by installing it on a test organization
- [x] 1.3 Decide the login helper host: `login.workaddict.me` if the `workaddict.me` zone is on Cloudflare, otherwise `*.workers.dev`; if it differs, update the `login-helper`, `github-sign-in` and `app-shell` deltas; verify with `openspec validate github-app-sign-in --strict`
- [ ] 1.4 Spike with a real app user token: run the existing repository checks, entry read/write, collaborators list and owner team-helper calls for (a) an org repository and (b) a collaborator on another user's personal repository; write down the results and the minimal permissions in design.md; if (b) fails, revise the `team-onboarding` delta to keep classic tokens on "A team on my account"

## 2. Login helper

- [x] 2.1 Create `login-helper/` (Worker `src/index.ts`, `wrangler.toml`, `package.json`, no runtime deps) per design D7; verify with vitest tests for valid code, GitHub error, foreign origin (no GitHub call), wrong `redirect_uri`, other path/method, and that `console` is never called with the body or token
- [x] 2.2 Add `.github/workflows/login-helper.yml` (tests, then the SHA-pinned wrangler action in the protected `login-helper` environment, `main` and `login-helper/**` only); verify by a run on a branch that the tests run and the deploy job is skipped
- [ ] 2.3 Write `login-helper/README.md` (purpose, what it sees and does not store, app settings, secret rotation, local `wrangler dev`); verify by following the local steps
- [x] 2.4 Deploy and smoke-test: `curl -X POST` from a foreign origin returns 403, and an `OPTIONS` from `https://workaddict.me` returns the CORS headers

## 3. GitHub sign-in core

- [x] 3.1 `src/config/github.ts` and the CSP origin from `LOGIN_HELPER_URL` (design D8); verify with the CSP test that the helper origin is in `connect-src` and nothing else changed
- [x] 3.2 `githubSignIn.ts`: start (state, PKCE S256, `sessionStorage`), callback parsing in `main.tsx` before the router with `replaceState`, state check, exchange via the helper (design D2); verify with unit tests for the challenge, a state mismatch (no fetch), a denied authorization and the cleanup of `sessionStorage`
- [x] 3.3 Storage: list installations and their repositories with pagination; verify with tests against mocked GitHub responses with 2 installations and 120 repositories
- [x] 3.4 Vault token kind `app` and `reusableTokens` for any owner (design D6); verify with `vault.test.ts` and the "One app token for several owners" scenario

## 4. Sign-in UI

- [x] 4.1 "Sign in with GitHub" as the primary action on `#/login`, "Sign in with a token instead" disclosure, button hidden when the client ID is empty; verify with `LoginPage`/`SignInPage` tests for both builds
- [x] 4.2 `RepoPicker` (sorted list, preselect single/hinted repository, install link, empty state with copyable owner message) and the checks after picking; verify with tests for several repositories, none, a hint and `noPushAccess`
- [x] 4.3 "+ Add workspace" with an `app` token lists unadded repositories without re-authorization; verify with a test adding `globex/hours`
- [x] 4.4 Error mapping for app tokens (`appNotInstalled`, `invalidToken` → sign in again, `loginFailed`) and the fix page content plus owner page `via=app` (design D5); verify with `FixPage` and `ApprovePage` tests for each new scenario
- [x] 4.5 i18n (en/de) for all new texts, plus a Settings link to GitHub's authorized applications page; verify with the i18n key-parity test

## 5. Setup wizard and join flow

- [x] 5.1 Setup wizard: replace the token approval and owner-token steps with "Install the Workaddict app" on all three paths, update the comparison text and step ids (`install`); verify with `onboardingPages.test.tsx` updated for every `team-onboarding` scenario
- [x] 5.2 Join flow: sign-in step with "Sign in with GitHub" and preselected repository, token link as an alternative, no classic token warning for `kind=user`; verify with the join scenarios in `onboardingPages.test.tsx`
- [x] 5.3 Setup check at sign-in: `appNotInstalled` links back to the install step; verify with a test
- [x] 5.4 Owner notice on the tracker for token workspaces (install the app so the team can sign in with GitHub), dismissible per repository; verify with `GitHubAppNotice.test.tsx`

## 6. Docs

- [x] 6.1 `SECURITY.md` (GitHub App permissions, non-expiring tokens, login helper threat model, token path without helper) and `README.md` (sign-in with GitHub, self-hosting without the app); verify against the "Login helper threat model" scenario
- [x] 6.2 Help content and token help page: GitHub sign-in first, tokens as advanced; verify with `help.test.ts`

## 7. Integration checks

- [x] 7.1 `npm test`, `npm run lint`, `npm run build` pass, and the login helper tests pass
- [ ] 7.2 End-to-end on the production build with the deployed helper: a new organization from the wizard, a member via the invite link, a personal-account collaborator, adding a second workspace, revoking the app on GitHub, then signing in again; no CSP violations in the console
- [x] 7.3 `openspec validate github-app-sign-in --strict` passes

## Workflow follow-up

- Archive `github-app-sign-in` after release.
- Revisit when GitHub adds CORS to the token endpoint; the helper can then be retired.

## Context

See proposal.md for the why. Constraints:

- The app is a static SPA on GitHub Pages with a `HashRouter`. The CSP `connect-src` allows only `api.github.com` and `*.clockify.me` (`vite.config.ts`).
- GitHub supports PKCE (since July 2025), but its token endpoint `github.com/login/oauth/access_token` sends no CORS headers and requires the client secret, so a browser cannot finish the OAuth exchange alone. The device flow has the same CORS limitation.
- Every GitHub call in `src/storage/github/` takes a bearer token. App user tokens are bearer tokens too, so the storage layer needs no change apart from listing installations.
- This change builds on `simplify-sign-in`: `#/login` (`SignInPage`) and the device-key vault.
- Decisions from the user: user tokens **do not expire**; the login helper runs on **Cloudflare Workers**.

## Goals / Non-Goals

**Goals:**
- A new member gets from the invite link to the tracker without creating a token.
- An organization owner installs one app instead of approving every member's token.
- The login helper is small enough to audit in a few minutes and holds no state.

**Non-Goals:**
- Expiring tokens and refresh (decided against; can be added later by turning on expiry and adding `/refresh`).
- Revoking the grant from the app (users revoke under GitHub → Settings → Applications; Settings links there).
- Replacing personal tokens for the MCP server.
- Creating repositories through the app.

## Decisions

### D1 GitHub App, not OAuth App
An OAuth App needs the `repo` scope, which reaches all of the user's private repositories. A GitHub App's user token reaches the intersection of the app's installations and the user's access, which is as narrow as a fine-grained token, and an organization installs it once. Permissions: Contents read & write, Metadata read. The spike (task 1) checks whether "Team members" (collaborators list) and the owner team helper need more, for example Members read, and adds only what is shown to be needed.

### D2 Web flow with PKCE and state, exchanged by the login helper
1. `githubSignIn.start(from, repoHint?)` creates `state` and a `code_verifier` (32 random bytes, base64url), stores them in `sessionStorage` under `workaddict.oauth`, and redirects to `https://github.com/login/oauth/authorize?client_id=…&redirect_uri=<origin>/&state=…&code_challenge=…&code_challenge_method=S256`.
2. GitHub returns to `https://workaddict.me/?code=…&state=…`. `main.tsx` reads `location.search` **before** the router mounts, removes it with `history.replaceState`, and hands `{ code, state }` to the auth layer.
3. The app posts `{ code, code_verifier, redirect_uri }` to `LOGIN_HELPER_URL/token` and gets `access_token`.
4. `GET /user` returns the login. `GET /user/installations` and `GET /user/installations/{id}/repositories` (paginated) feed the repository picker.

- *Rejected:* the device flow (the same CORS problem, and users have to type a code); an implicit flow (GitHub doesn't offer one).
- `from` (start / setup / join / add) and `repoHint` travel in `sessionStorage` next to `state`, not in the URL.

### D3 Non-expiring user tokens
"Expire user authorization tokens" is turned off in the app settings. The helper is needed only at sign-in, and saved sessions never depend on it. Trade-off: a leaked token stays valid until the user revokes it or the app is uninstalled. This is the same as fine-grained tokens with a long lifetime today.

### D4 Install and authorize in one trip
The app's "Request user authorization (OAuth) during installation" is turned on. GitHub then disables the Setup URL field and sends the user to the callback URL after installing, with `code`, `installation_id` and `setup_action=install`. That `code` was issued without our PKCE challenge and without our `state`, so the app never exchanges it: when the return has `setup_action` and no matching `state` in this tab, the app drops the code and starts a normal `githubSignIn.start(from)` (stored `from` kept when present). The user has just authorized, so GitHub redirects straight back without a prompt, and the second return goes through the normal PKCE and state checks. The installation link is `https://github.com/apps/<slug>/installations/new`. When the target account is known, it uses `…/installations/new/permissions?target_id=<id>`, with the id from `GET /users/<login>` (public, no token needed), and falls back to the plain link. Callback URLs registered: `https://workaddict.me/` and `http://localhost:5173/`.

### D5 Error mapping for app tokens
With an app token, a repository is invisible (404) when either the user lacks access or the app is not installed for it. `signIn` with an `app` token maps 404 on the repository to `appNotInstalled`. The fix text covers both causes ("an owner has to install the app, or you have no access yet"). In the join flow the member has already confirmed access, so the install hint fits. `ownerNotFound` and `rateLimit` keep their meaning, and `invalidToken` (401) means "sign in with GitHub again".

### D6 Vault: token kind `app`
`VaultToken.kind` gains `'app'`. `reusableTokens()` offers a non-rejected `app` token for every owner. The add-workspace page lists the reachable repositories that are not yet workspaces (D2 step 4). "Replace token" for an `app` token starts a GitHub sign-in and replaces the token for all workspaces that reference it.

### D7 Login helper on Cloudflare Workers
`login-helper/src/index.ts`, about 60 lines and with no dependencies:
- `OPTIONS` and `POST /token` only
- check `Origin` against `ALLOWED_ORIGINS` and `redirect_uri` against the same list
- `fetch` GitHub with `Accept: application/json` and the `CLIENT_ID`/`CLIENT_SECRET` env vars
- return only `access_token`, `token_type` and `scope`, or `error`
- log nothing but status and origin

Tests use vitest against the exported `fetch` handler with a stubbed global `fetch`. Deploy: `.github/workflows/login-helper.yml`, triggered on `push` to `main` with a `login-helper/**` path filter. It runs the tests, then `cloudflare/wrangler-action` pinned by SHA, in a protected `login-helper` environment that holds `CLOUDFLARE_API_TOKEN`. `CLIENT_SECRET` is set once with `wrangler secret put` and never stored in GitHub. Host: `https://workaddict-login.b-lehner1.workers.dev` (the account's workers.dev subdomain). Task 1.3 first chose the custom domain `login.workaddict.me`, but `workaddict.me`'s DNS is at World4You, not on Cloudflare, so the workers.dev fallback was taken on 2026-11-30; spec, CSP and defaults changed together. Moving the zone to Cloudflare later allows a custom domain again (change `LOGIN_HELPER_URL` default, CSP follows).

### D8 Configuration
`src/config/github.ts` exports `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_SLUG` and `LOGIN_HELPER_URL`. The client ID is public by design. The CSP in `vite.config.ts` uses `LOGIN_HELPER_URL`'s origin. In dev, `LOGIN_HELPER_URL` can point at `wrangler dev` (`http://localhost:8787`), which the dev CSP allows.

### D9 Where the token path stays
The sign-in page has "Sign in with a token instead" (a disclosure that shows today's form). The join flow and add-workspace page have the same link. The setup wizard shows only the app path. Self-hosters can set `GITHUB_APP_CLIENT_ID` empty at build time, which hides the GitHub button and makes the token form primary. In such a build the setup wizard and the join flow keep today's token steps (approval, own token, classic token for personal-account teams), because nobody can install an app; the step ids `install` and `token` therefore coexist in `SETUP_STEPS`. Build-time variables: `VITE_GITHUB_APP_CLIENT_ID`, `VITE_GITHUB_APP_SLUG`, `VITE_LOGIN_HELPER_URL` (unset = the Workaddict defaults).

## Spike results (task 1.4, 2026-11-30)

App permissions: Contents read and write, Metadata read. Token from a real "Sign in with GitHub" (`ghu_…`, exchanged by the deployed helper), user BenediktLehner (org owner).

**(a) Organization repository `Workaddict/time-data`** (app installed with "Only select repositories"):

| Call | Result |
| --- | --- |
| `GET /user` | 200 |
| `GET /repos/Workaddict/time-data` (access and push check) | 200, `permissions.push: true` |
| `GET /repos/…/collaborators` ("Team members") | 200 |
| `GET /repos/…/git/trees/main?recursive=1`, `GET /repos/…/contents/tracker.json` (entry read) | 200 |
| `PUT` + `DELETE /repos/…/contents/…` (write) | 201, 200 |
| `POST /repos/…/git/trees`, `POST /repos/…/git/commits` (multi-file write path) | 201, 201 |
| `GET /users/Workaddict` | 200 |
| `GET /user/installations` | 200 |
| `GET /orgs/Workaddict/members` | 200 but empty (needs Members permission; not used by the app) |

No extra permission is needed for the existing calls. The owner team helper only links to GitHub pages and makes no API calls.

**(b) Collaborator on another user's personal repository:** pending (repository to be named).

## Risks / Trade-offs

- [The login helper is compromised or a malicious version is deployed and steals tokens during sign-ins] → No dependencies, deploy only from `main` through a protected environment, Cloudflare account with 2FA, logs without bodies, code reviewed in this repository. Already signed-in sessions are not affected.
- [A non-expiring token leaks] → Narrow app permissions, and Settings links to GitHub's authorized-apps page for revocation. `SECURITY.md` states it.
- [Organizations restrict third-party apps or members cannot install] → Installation is an owner step in the wizard anyway. `appNotInstalled` gives members a ready message, and the token path remains.
- [Collaborators on a personal account cannot use the app token] → The spike (task 1.1) checks this first. If it fails, the "A team on my account" path keeps the classic-token steps, and the `team-onboarding` delta is revised before task group 5.
- [GitHub ships CORS for the token endpoint later] → The helper becomes removable. `githubSignIn` keeps the exchange behind one function so it can switch to calling GitHub directly.
- [Callback with `?code` lands on a cached old app version] → The old version ignores the query string. The user sees the start page and can try again. Acceptable for the release window.

## Migration Plan

1. Register the GitHub App and deploy the helper (tasks 1 and 2) before any app release.
2. Release the app with the GitHub button. Existing token workspaces are untouched.
3. Rollback: rebuild with an empty `GITHUB_APP_CLIENT_ID` (hides the button). Stored `app` tokens keep working, because they don't need the helper.

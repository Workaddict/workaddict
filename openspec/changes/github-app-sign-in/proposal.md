## Why

The biggest hurdle before the first time entry is the GitHub token. People have to create a fine-grained token (resource owner, repository selection, permissions), wait for an organization owner to approve it, copy it, and type `owner/name` by hand. Repositories in another person's account even need a classic token that reaches all of the member's repositories. Most sign-in errors on the fix page come from this step. A "Sign in with GitHub" button removes it.

## What Changes

- **Workaddict GitHub App.** A public GitHub App with the permissions Contents read and write plus Metadata read, and whatever else the spike shows the existing API calls need. User access tokens do not expire. A token reaches only repositories where the app is installed **and** the user has access, which is as narrow as a fine-grained token.
- **"Sign in with GitHub"** becomes the primary sign-in on `#/login`, in the setup wizard and in the join flow. It runs the OAuth web flow with PKCE and `state`. After authorization the user **picks a repository from a list** instead of typing `owner/name`.
- **Login helper:** a small open-source Cloudflare Worker at `https://workaddict-login.b-lehner1.workers.dev`, kept in this repository. It holds the app's client secret and only exchanges the authorization code for a token. It stores and logs nothing. This is needed because GitHub's token endpoint has no CORS and requires the client secret.
- **Setup wizard and join flow without token steps.** The organization path replaces "token approval policy" and "create the owner's own token" with "Install the Workaddict app". Members only accept the invitation and sign in. The personal-account path no longer needs classic tokens (if the spike confirms it).
- **Fix page:** new errors `appNotInstalled` (with a copyable message and an owner link to install the app) and `loginFailed` (the login helper or GitHub authorization failed).
- **Adding a workspace** with a GitHub sign-in shows the remaining repositories as a list, using the stored app token.
- **Personal tokens stay available** as "Sign in with a token instead" (advanced), for self-hosters, the MCP server and people who prefer not to use the login helper. Existing token workspaces keep working.
- **CSP:** `connect-src` adds `https://workaddict-login.b-lehner1.workers.dev`.
- **BREAKING (security model):** `SECURITY.md` no longer says "no server of its own". It describes the login helper: what it sees (the code and the token, once, in transit), what it does not do (store, log, or call anything except GitHub's token endpoint), and that the token path avoids it entirely.

Depends on `simplify-sign-in` (the `#/login` page, the device-key vault).

## Capabilities

### New Capabilities
- `github-sign-in`: signing in with the Workaddict GitHub App: authorization with PKCE and state, the repository picker, app installation links, storing the app token in the vault, adding workspaces from the picker, and the fallback to a personal token.
- `login-helper`: the code-for-token exchange service: its one endpoint, allowed origin, what it may log and store, and how it is deployed.

### Modified Capabilities
- `team-onboarding`: "Setup path for one person or a team", "Personalized setup steps", "Join flow" and "Setup check at sign-in" use app installation and GitHub sign-in instead of token steps.
- `sign-in-recovery`: "Steps per sign-in error" adds `appNotInstalled` and `loginFailed`; "Owner action page" offers installing the app.
- `profile-vault`: "Workspaces and tokens" adds the token kind `app`, which can serve repositories of several owners.
- `app-shell`: "Content Security Policy" allows the login helper; "Security policy" covers the login helper and the GitHub App.

## Impact

- New `login-helper/` (Cloudflare Worker, about 60 lines, its own `wrangler.toml` and tests) and a deploy workflow `.github/workflows/login-helper.yml` that uses the Wrangler action with a Cloudflare API token secret.
- GitHub App registration under the Workaddict organization: callback URL, setup URL, permissions, and "Expire user authorization tokens" turned off. This is done by hand and documented in `login-helper/README.md`.
- `src/features/auth/` (new `githubSignIn.ts`, `RepoPicker.tsx`, `SignInPage`, `useSignIn.ts`, `AuthContext.tsx`), `src/features/onboarding/` (`SetupPage.tsx`, `JoinPage.tsx`, `ApprovePage.tsx`, `githubLinks.ts`), `src/features/auth/FixPage.tsx`, `src/features/profiles/vault.ts` (token kind), `src/storage/github/` (installation and repository listing).
- `vite.config.ts` CSP, `src/i18n/*`, help content, `README.md`, `SECURITY.md`.
- Ongoing costs: Cloudflare Workers free tier, a `workaddict-login.b-lehner1.workers.dev` DNS record, and rotating the client secret.
- The MCP server stays on personal tokens. The browser AI tools run inside the app and use whichever token the workspace holds.

# Workaddict login helper

A Cloudflare Worker at `https://workaddict-login.b-lehner1.workers.dev` that finishes "Sign in with GitHub" for
the Workaddict app.

## Why it exists

Workaddict is a static app on GitHub Pages with no server of its own. GitHub's token endpoint
(`https://github.com/login/oauth/access_token`) requires the app's client secret and sends no
CORS headers, so a browser cannot trade an authorization code for a token by itself. This
Worker does that one step and nothing else.

Signing in with a personal access token does not use the helper, and neither do saved
sessions: once signed in, the app talks to `api.github.com` directly.

## What it does

`POST /token` with JSON `{ code, code_verifier, redirect_uri }`:

1. Refuses the request (403) unless the `Origin` header is one of `ALLOWED_ORIGINS`. GitHub is
   not contacted.
2. Refuses (400) a `redirect_uri` whose origin is not the calling origin, and malformed bodies.
3. Posts the code, the PKCE verifier, the redirect URI, `CLIENT_ID` and `CLIENT_SECRET` to
   GitHub's token endpoint.
4. Returns only `{ access_token, token_type, scope }`, or `{ error }` with GitHub's error code.

`OPTIONS /token` answers the CORS preflight for allowed origins. Every other path answers 404,
every other method 405.

## What it sees and what it keeps

- It sees the authorization code, the PKCE verifier and the resulting token once, in transit.
- It stores nothing: no database, no KV, no cache.
- Its only log line per request is `{"status":…,"origin":…}`. It never logs bodies, codes,
  verifiers, tokens or GitHub's answers. Stored Worker logs are turned off
  (`[observability] enabled = false`); `npm run tail` shows the lines live.
- It has no runtime dependencies. `src/index.ts` is the whole service.

The tests in `src/index.test.ts` check the origin rules, the error paths and that nothing
secret reaches `console`.

## GitHub App settings it relies on

The Workaddict GitHub App (`https://github.com/apps/workaddict`, owned by the Workaddict
organization):

| Setting                                                | Value                                              |
| ------------------------------------------------------ | -------------------------------------------------- |
| Callback URLs                                          | `https://workaddict.me/`, `http://localhost:5173/` |
| Expire user authorization tokens                       | off (tokens do not expire)                         |
| Request user authorization (OAuth) during installation | on (GitHub then disables the Setup URL)            |
| Device flow                                            | off                                                |
| Webhook                                                | inactive                                           |
| Repository permissions                                 | Contents: read and write, Metadata: read           |
| Account and organization permissions                   | none                                               |
| Where can it be installed                              | any account                                        |

The client ID is public and set in `wrangler.toml` and `src/config/github.ts` in the app.
The client secret lives only in Cloudflare as a Worker secret.

## Deployment

`.github/workflows/login-helper.yml` runs the type check, lint and tests on every pull request
that touches `login-helper/`, and deploys with the SHA-pinned `cloudflare/wrangler-action` only
on pushes to `main`. The deploy job runs in the protected `login-helper` environment, which
holds:

- `CLOUDFLARE_API_TOKEN`: a Cloudflare API token with "Workers Scripts: Edit" for this account
  only (template "Edit Cloudflare Workers", trimmed).
- `CLOUDFLARE_ACCOUNT_ID`.

The Cloudflare account must use two-factor authentication. The helper is served at the account's
workers.dev address, `https://workaddict-login.b-lehner1.workers.dev` (`workers_dev = true` in
`wrangler.toml`), because `workaddict.me`'s DNS is not on Cloudflare. If the zone moves to
Cloudflare later, a custom domain can be added; then change `DEFAULT_LOGIN_HELPER_URL` in
`src/config/githubApp.ts`, and the CSP follows.

### First deploy

```sh
cd login-helper
npx wrangler@4 login
npx wrangler@4 secret put CLIENT_SECRET   # paste the GitHub App's client secret
npx wrangler@4 deploy
```

Smoke test:

```sh
# Foreign origin: 403, GitHub is not called
curl -i -X POST https://workaddict-login.b-lehner1.workers.dev/token -H 'Origin: https://evil.example' \
  -H 'Content-Type: application/json' -d '{}'

# Preflight from the app: 204 with Access-Control-Allow-Origin: https://workaddict.me
curl -i -X OPTIONS https://workaddict-login.b-lehner1.workers.dev/token -H 'Origin: https://workaddict.me'
```

### Rotating the client secret

1. In the GitHub App settings, click "Generate a new client secret". The old one keeps working.
2. `npx wrangler@4 secret put CLIENT_SECRET` with the new secret. This takes effect at once.
3. Try a sign-in on `https://workaddict.me`, then delete the old secret on GitHub.

Rotating does not sign anybody out: issued user tokens stay valid.

## Local development

1. Create `login-helper/.dev.vars` (git-ignored) with `CLIENT_SECRET=<the client secret>`.
2. `npm run dev` in `login-helper/` starts the helper on `http://localhost:8787`.
3. Start the app with the helper URL: `VITE_LOGIN_HELPER_URL=http://localhost:8787 npm run dev`
   in the repository root, then use "Sign in with GitHub" on `http://localhost:5173`.

Tests: `npm test` in `login-helper/`, or `npx vitest run login-helper` in the root.

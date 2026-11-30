# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report them privately through GitHub: open the repository's **Security** tab and click **Report a vulnerability** ([direct link](https://github.com/Workaddict/workaddict/security/advisories/new)). Include steps to reproduce and, if you can, the affected version (commit).

Once a fix is deployed, the advisory is published and you are credited unless you prefer otherwise.

## Supported versions

Only the latest version on `main`, as deployed to GitHub Pages, receives fixes. If you host your own copy, update it from `main`.

## Threat model

Workaddict is a static website. The browser talks directly to the GitHub API with each member's token, and all data lives in a private repository the team controls. The only server-side part is the **login helper** for "Sign in with GitHub" (see below): it is used once per GitHub sign-in and never for saved sessions or personal-token sign-ins.

### Sign in with GitHub (the Workaddict GitHub App)

- **Permissions.** The [Workaddict GitHub App](https://github.com/apps/workaddict) asks only for **Contents: read and write** and **Metadata: read** on the repositories it is installed on. It requests no account or organization permissions and receives no webhooks.
- **What a sign-in token reaches.** A user token of the app reaches only repositories where the app is installed **and** the user has access, the same narrow scope as a fine-grained token limited to the data repository. Owners choose "Only select repositories" when installing.
- **Tokens do not expire.** "Expire user authorization tokens" is turned off, so saved sessions never depend on the login helper. A leaked token stays valid until the user revokes it under GitHub → Settings → Applications → Authorized GitHub Apps (linked from Workaddict's Settings) or an owner uninstalls the app. It is stored and protected exactly like a personal access token (see the vault below).
- **The OAuth flow.** The app uses the authorization code flow with PKCE (S256) and a random `state`. Both live only in the signing-in tab's `sessionStorage` and are deleted when the sign-in ends, whatever the outcome. A return with a `state` the tab did not create is refused without contacting the login helper. `code` and `state` are removed from the address before the app starts, so they do not stay in the history. A code from installing the app (which carries no PKCE challenge) is never used; the app starts a fresh sign-in instead.

### Login helper

GitHub's token endpoint needs the app's client secret and allows no cross-origin requests, so a small Cloudflare Worker at `https://workaddict-login.b-lehner1.workers.dev` trades the authorization code for the token. Its source is [`login-helper/`](login-helper/) in this repository (one file, no runtime dependencies, with tests).

- **What it sees:** the authorization code, the PKCE verifier and the resulting token, **once, in transit**.
- **What it does not do:** it stores nothing (no database, key-value store or cache) and logs neither the request body, the code, the verifier, the token nor GitHub's answer. Its only log line is the status code and the calling origin. It calls nothing except GitHub's token endpoint.
- **Who can use it:** only the configured app origins (`https://workaddict.me` and `http://localhost:5173` for development). Other origins get 403 without a call to GitHub, and the `redirect_uri` must belong to the calling origin.
- **Deployment:** only from `main`, through a protected GitHub environment, with a SHA-pinned Wrangler action. The client secret exists only as an encrypted Worker secret, never in the repository or in GitHub.
- **Not used by:** signing in with a personal access token, saved sessions, and anything after sign-in. If the helper is down, signed-in users keep working; new sign-ins can use a token instead.
- **Self-hosting:** builds with an empty `VITE_GITHUB_APP_CLIENT_ID` hide "Sign in with GitHub" and never contact the helper.

**What the app protects against**

- **Script injection (XSS).** A strict Content Security Policy allows scripts only from the app's own origin and network requests only to `api.github.com`, the login helper `workaddict-login.b-lehner1.workers.dev` and `*.clockify.me`. Trusted Types are enforced, so no string can reach an HTML or script sink, and inline styles are not allowed. React escapes all rendered data.
- **Clickjacking.** The app does not render inside a frame. (The usual `frame-ancestors` header is not available on GitHub Pages, so this is enforced in the app.)
- **Malformed or malicious repository data.** Any member with push access can write anything into the data repository. The app validates every file: invalid records are not shown and are kept unchanged on write, an entry must belong to the member whose file it is in, colors and logins must have a safe format, and files over 2 MB are not loaded. Problems are listed in a notice instead of breaking the app for the team.
- **Tokens at rest.** "Stay signed in on this device" stores tokens only in an encrypted workspace vault in `localStorage`, encrypted with AES-GCM-256 under a fresh IV on every write. Tokens, repository names, labels and logins are all inside the ciphertext; only the kind of protection (and for a password its key derivation parameters), a check value and a write counter are plaintext. No key and no token leaves the browser.
- **Device key (default).** Without a password, the vault key is a random AES-GCM-256 key generated in the browser as a non-extractable WebCrypto key and kept in IndexedDB. Script in the app can use it but cannot read the raw key bytes, and `localStorage` holds no key material. The app opens saved workspaces without a prompt, and repository data may be cached on disk. If the browser clears IndexedDB but keeps `localStorage`, the vault cannot be opened any more; the user signs in again and the vault is replaced.
- **Optional password.** "Lock with a password" re-encrypts the vault under a key derived from the password (PBKDF2-SHA256, 600,000 iterations, random salt) and deletes the device key. The key then lives only in the memory of open tabs, which share it over a `BroadcastChannel`; the app asks for the password when no tab is unlocked. Repository data is cached in memory only. "Lock" removes the key from every tab. The password cannot be recovered; "Reset workspaces" deletes the vault. Vaults created by earlier versions keep their passphrase as this password, or move to a device key if they were in "Stay unlocked" mode.
- **Exported workspaces.** An export is encrypted with a file password chosen at export time (PBKDF2-SHA256, 600,000 iterations, new salt), independent of the vault's own protection. The device key is never written to a file. The file contains no plaintext token or repository name and is useless without its password.
- **Data left on shared devices.** Signing in without saving keeps the token in `sessionStorage` for that tab only, and repository data is cached in memory only. "Sign out" removes the token and cached data; "Forget all workspaces on this device" removes the vault, the stored key and all cached data, and signs out every open tab.
- **Supply-chain attacks on the build.** GitHub Actions are pinned to commit SHAs, dependencies are installed without running install scripts, the deploy fails on known high-severity vulnerabilities, and dependency updates wait 7 days after release.

**What it does not protect against**

- **Members with write access.** Roles (worker, editor, team leader) are enforced by the app, not by GitHub. A member can change any file directly on GitHub or through the API. Every change is a commit naming its author, so it can be found and reverted. Only give repository access to people you trust.
- **Script running in the app (XSS).** While the app is unlocked, the vault key can be used and decrypted tokens are in memory, so script running in the app's origin could read them. A non-extractable device key keeps the raw key bytes from being read out, but not the tokens it decrypts. The vault protects tokens at rest and in export files; the Content Security Policy and Trusted Types remain the defense against XSS.
- **Someone using the same browser profile.** Without a password, anyone who can use the browser profile can open the saved workspaces, just as they could open any site the user stays signed in to. On shared computers, sign in without "Stay signed in on this device" or set a password.
- **A weak password.** Anyone who has a password-protected vault (from the browser profile) or an export file can try passwords offline. The 10-character minimum, the strength hint and 600,000 PBKDF2 iterations slow this down but cannot make a guessable password safe.
- **A compromised browser or device.** Malware with access to the browser profile can use the device key or wait for the password. Sessions remembered in plaintext by earlier versions are moved into the vault on the next start; they stay readable in `localStorage` only while the browser cannot store a key. Use fine-grained tokens limited to the data repository, with an expiration date, and revoke a token on GitHub if it may have leaked.
- **A compromised login helper.** Someone who takes over the Worker or its deployment could capture the tokens of people who sign in with GitHub while it is compromised. Already signed-in sessions and personal-token sign-ins are not affected. The helper's small size, review in this repository, protected deployment and a Cloudflare account with two-factor authentication reduce this risk; people who prefer not to trust it can sign in with a token instead.
- **A leaked sign-in token.** Because GitHub sign-in tokens do not expire, revoke the Workaddict app under GitHub → Settings → Applications if a device may be compromised, then sign in again.
- **Broad classic tokens.** A classic token with the `repo` scope can access all of its owner's repositories. The app warns about classic tokens but allows them, because they are the only option for data repositories owned by another personal account.

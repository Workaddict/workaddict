## Context

See proposal.md for the why. Current state, as it matters here:

- The vault (`src/features/profiles/vault.ts`, format `v1`) is `{ v, kdf: PBKDF2 params, check, data, rev }`. `kdf` is required and must be PBKDF2. `check` is a sealed constant, used to tell a wrong key from a good one.
- `vaultStore.ts` has two unlock modes. In `ask` the key lives in tab memory and is shared over the BroadcastChannel. In `stay` the PBKDF2-derived key is also stored in IndexedDB (`workaddict-keys`/`vault`, via `vaultSync.ts` `env.keys`) and `init()` unlocks from it.
- Export writes the vault blob as is, so the file is protected by the vault passphrase. Import derives the key from the file's passphrase and either `adopt`s the blob or merges.
- `SignInForm.tsx` runs a `create` step (passphrase twice plus mode) **before** `useSignIn` checks the token. The repository and token inputs are set to `readOnly` during that step, which renders as a light grey box in the dark theme.
- The sign-in form is embedded in `LoginPage.tsx` next to the landing intro. `UnlockScreen` and `ProfilePicker` replace the page when a vault exists.
- `add-in-app-help` and `add-project-new-repo` are not archived yet. Their deltas change `app-shell` Navigation/Settings and `profile-vault` "Adding a project". This change's deltas are written against their text.

## Goals / Non-Goals

**Goals:**
- No password prompt anywhere in the default path from "Sign in" to the tracker.
- Two vault states only, "device key" or "password". No third mode.
- Existing vaults and export files keep working without user action, except for the one question to "Ask on every visit" users.

**Non-Goals:**
- Signing in with GitHub, a GitHub App or any server (change `github-app-sign-in`).
- Changes to the setup wizard, join flow or fix page beyond pointing "Change token or repository" at `#/login`.
- Redesign of the landing page beyond removing the form and adding the "Sign in" entry points.

## Decisions

### D1 Vault format v2 with a protection field
`kdf` becomes a union: `{ name: 'device' }` or the existing PBKDF2 params. `VAULT_VERSION` goes to 2. `parseVault` accepts v1 (always PBKDF2) and v2. Vaults are written as v2.
- *Alternative:* a separate `protection` field next to an optional `kdf`. Rejected: it allows two fields that contradict each other.
- Export files keep the v1 shape (always PBKDF2, see D4), so older app versions can still import them.

### D2 Device key = random non-extractable AES-GCM key in IndexedDB
`crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt','decrypt'])`, stored in the same `env.keys` slot that `stay` uses today. `init()` tries the stored key against `check`:
- it opens the vault → status `unlocked`
- the vault is `device` but no key or a wrong key → new status `unreadable`, which `LoginPage` shows as the "Device key lost" message (spec). A saved sign-in then calls `create`, which overwrites the vault.
- *Alternative:* keep a PBKDF2 key derived from a random, generated passphrase stored in `localStorage`. Rejected: key material in `localStorage` is readable, while a non-extractable `CryptoKey` is not.
- The BroadcastChannel key sharing stays for password vaults only. Device vaults have every tab load the key from IndexedDB itself.

### D3 Store API
`UnlockMode`, `setMode` and the `mode` field go away. New and changed methods:
- `create(data?)`: device vault.
- `setPassword(password)`: device → password. Deletes the stored key.
- `changePassword(current, next)`
- `removePassword(current)`: password → device.
- `unlock(password)`
- `adopt(data)`: re-seals under a new device key.
- `exportFile(password)`: returns a v1-shaped PBKDF2 blob.

`VaultSnapshot` gains `protection: 'device' | 'password'`. Every switch between protections re-seals under the cross-tab Web Lock, like `changePassphrase` does today.

### D4 Export re-seals under the file password
Export derives a fresh PBKDF2 key from the file password (new salt, 600k iterations) and seals the decrypted data. The vault's own key is never written to a file. Import is unchanged apart from wording: derive, open, then `adopt` (no vault) or merge (unlocked vault). Without a vault, import no longer asks for a mode.

### D5 Migration at `init()`
1. Plaintext `workaddict.session` without a vault: sign in as today, then `create(data)` with a device key and delete the plaintext entry. The `MigrationNotice` component and "Protect with a passphrase" go away. When IndexedDB cannot store a key, keep the plaintext session; the next visit tries again.
2. v1 vault and `workaddict.vaultUnlock === 'stay'` and the stored key opens it: re-seal under a new device key, delete `workaddict.vaultUnlock`.
3. v1 vault in `ask` mode: treat it as `password`. After the first successful `unlock`, show a one-time dialog with "Keep password" and "Remove password". Remember the answer in `localStorage` key `workaddict.passwordAsked`. "Remove password" calls `removePassword` with the password just entered, kept in memory for that dialog only.
4. v1 `stay` vault whose stored key is missing: treat it as `password`, like step 3.

### D6 Sign-in flow without a create step
`SignInForm` loses the `create` step, `NewPassphraseFields` and the `newVault` argument. `useSignIn` checks first. On success with save checked:
- no vault → `vault.create()`, then add the workspace
- unlocked vault → add the workspace
- locked password vault → the existing "Unlock to save" step stays (password field only). That is the only case where a password shows up during sign-in, and only for users who set one.

Inputs are never set to `readOnly` during submission. They stay editable and the button is disabled while busy.

### D7 Routes and pages
The logged-out routes get `login` → new `SignInPage` (centered card, header, "Back to start page"). `*` keeps `LoginPage`, renamed to `StartPage`-style landing content without the form. The existing signed-in `StartPage` stays as it is. The locked or unlocked vault screens (`UnlockScreen`, `ProfilePicker`) are shown on both `*` and `login`.
- `FixPage` "Change token or repository" for `from=start` navigates to `/login` with `state.resume`.
- `AuthContext` logout reasons (`sessionExpired`, `unreachable`) navigate to `/login`, where the banners render.
- `HowItWorks` step 3 and the header button link to `/login`. `showSignIn` scrolling goes away.

### D8 Wording
English "passphrase" becomes "password"; German "Passphrase" becomes "Passwort". The i18n keys are renamed too (`profiles.passphrase*` → `profiles.password*`), so grep finds no leftovers. The sign-in form no longer mentions workspaces, encryption or passwords. Its only device note is "Not for shared computers." / "Nicht auf gemeinsam genutzten Computern." Terms visible before the tracker drop to: data repository, token. "Workspace" appears only in the menu, Settings and the picker. A test greps `src/i18n` and the help content for `/passphrase/i`.

### D9 Styling
A shared `.choice-group` style (no browser fieldset border, legend as a field label, options as padded rows with a hover and checked state) replaces the bare `fieldset` in `VaultForms` and the token reuse choice. A `.input[readonly]` rule uses the normal input background as a safety net. `SignInPage` uses `.login-card` at about 420 px wide, centered vertically on tall screens.

## Risks / Trade-offs

- [Without a password, anyone using the same browser profile can open the workspaces] → This is today's "Stay unlocked" behavior, which most users chose. The sign-in note and Settings point people on shared computers to "Lock with a password" or to unchecking "Stay signed in". `SECURITY.md` states it.
- [Browser clears IndexedDB but keeps `localStorage`] → The `unreadable` state with a clear message, and the next saved sign-in replaces the vault. Nothing on GitHub is affected.
- [IndexedDB unavailable, for example in some private modes] → `create()` fails. The sign-in falls back to a tab-only session with a note that the browser cannot save sign-ins.
- [Migration bug locks users out] → v1 parsing stays. Re-sealing happens only after the old key has opened the vault, and under the Web Lock. Tests cover stay, ask, a missing key and the plaintext session. "Reset workspaces" remains the escape hatch.
- [Archive order with the in-flight changes] → Archive `add-in-app-help` and `add-project-new-repo` before this change. Tasks include a check.
- [Bookmarks and help links that expect the form on the start page] → `#/login` is new, and the start page links to it prominently. Old `#/` links still work.

## Migration Plan

Ships as a normal release. Migration runs client-side on the first start after the update (D5). Rollback: an older app version cannot read v2 vaults. It shows them as a broken vault and offers "Reset workspaces". Export files stay v1, so they can be imported by either version. If a rollback is needed, users re-enter their tokens or import an export.

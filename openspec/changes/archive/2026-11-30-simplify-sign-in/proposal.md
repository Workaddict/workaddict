## Why

Signing in is the part users complain about most: they find it ugly and too complicated, and they don't understand the passphrase, neither the word nor what it is for. Before they ever see the tracker they have to understand six terms (data repository, token, workspace, passphrase, unlock, unlock mode). They are also asked to invent a passphrase before the app has even checked their token. For everyone who chose "Stay unlocked on this device" the passphrase does nothing day to day: a stored key unlocks the vault anyway.

## What Changes

- **No password by default.** Saved workspaces are encrypted with a random device key that the browser keeps and cannot export. Saving a workspace asks for nothing beyond repository and token. Day to day this protects as well as "Stay unlocked on this device" does today.
- **Optional password.** Settings offers "Lock with a password (for shared computers)". With a password, the app asks for it on every visit (today's "Ask on every visit"). The password can be changed or removed. The unlock-mode choice (ask / stay) goes away.
- **BREAKING (wording):** "Passphrase" becomes **"Password"** ("Passwort" in German) everywhere: UI, help content, README and `SECURITY.md`. Fewer terms, no crypto jargon such as "non-extractable key".
- **Check first, then save.** The token and repository are checked before anything is stored. No extra step comes between "Sign in" and the tracker.
- **"Stay signed in on this device"** replaces "Save as a workspace on this device" as the checkbox on the sign-in form (on by default). Unchecked means a tab-only session, as today.
- **Export asks for a file password** when exporting (entered twice), independent of whether the vault has a password. Import asks for the file's password as today. Existing export files keep working.
- **Migration:**
  - Existing vaults in "Stay unlocked" mode switch to the device key without asking.
  - Existing vaults in "Ask on every visit" mode keep their passphrase as a password. After the next unlock, the app asks once: keep asking for it, or remove it.
  - Remembered plaintext sessions from older versions move into a device-key vault without asking ("Protect with a passphrase" goes away).
- **Dedicated sign-in screen** at `#/login`: a focused, single-column card instead of a side column on the landing page. The landing page keeps its intro and gets a "Sign in" button in the header and the intro.
- **Visual fixes:** no grey read-only token field, a styled radio group instead of the browser's default fieldset frame, at most one short hint per option, and button labels that name the step.
- **Lock** exists only when a password is set. Without one, the avatar menu shows no "Lock".

Not part of this change: signing in with GitHub (a GitHub App and a login helper). That is a separate change, `github-app-sign-in`.

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `profile-vault`: vault protection by device key or optional password, creating the vault after the check, unlock screen, lock, reset, change/remove password, export with a file password, import without mode choice, migration of passphrase vaults and plaintext sessions.
- `auth-and-workspace`: "Session persistence" ("Stay signed in on this device", no passphrase), "Logout" (Lock only with a password), and a new dedicated sign-in page.
- `landing-page`: the sign-in form moves to `#/login`; the intro and the "How it works" steps link to it; the "Unchanged sign-in behavior" requirement is replaced.
- `app-shell`: "Navigation" (Lock only with a password), "Settings page" (Workspaces section without unlock mode, with password actions), "Security policy" (device key and optional password in the threat model), and "Consistent German terminology" ("Passwort", not "Passphrase").

## Impact

- `src/features/profiles/`: `vaultCrypto.ts`, `vaultStore.ts`, `vault.ts` (format), `vaultSync.ts`, `VaultForms.tsx`, `StartScreens.tsx`, `ImportExport.tsx`, `ProfilesSection.tsx`, `MigrationNotice.tsx` (removed), `passphrase.ts` (renamed to `password.ts`), and their tests.
- `src/features/auth/`: `SignInForm.tsx`, `LoginPage.tsx`, `useSignIn.ts`, `AuthContext.tsx`, a new sign-in page; `src/app/App.tsx` (route `login`), `src/app/Layout.tsx` (avatar menu).
- `src/i18n/en.ts`, `de.ts`, `help.en.ts`, `help.de.ts`, `src/features/help/content/*`, `src/styles/global.css`.
- `README.md`, `SECURITY.md`.
- No new dependencies. The CSP stays unchanged. No server.
- Depends on `add-in-app-help` and `add-project-new-repo` being archived first, because this change's `app-shell` and `profile-vault` deltas build on their text.

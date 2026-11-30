# Tasks

## 1. Prerequisites

- [x] 1.1 Confirm `add-in-app-help` and `add-project-new-repo` are archived (or archive them) so their `app-shell` and `profile-vault` deltas are in `openspec/specs/`; verify with `openspec list` showing neither as in progress

## 2. Vault core: device key and password

- [x] 2.1 Vault format v2 in `vault.ts`: `kdf` as `{ name: 'device' }` or PBKDF2, `parseVault` accepts v1 and v2, writes v2 (design D1); verify with new `vault.test.ts` cases for v1, v2 device, v2 password and a malformed `kdf`
- [x] 2.2 `vaultCrypto.ts`: `newDeviceKey()` (non-extractable AES-GCM-256); verify with a test that `crypto.subtle.exportKey` on it rejects
- [x] 2.3 `vaultStore.ts` API per design D3: `create(data?)` with a device key, `setPassword`, `changePassword`, `removePassword`, `unlock(password)`, `adopt(data)`, `protection` in the snapshot; remove `UnlockMode`, `setMode`, `mode`; verify with `vaultStore.test.ts` covering each transition, cross-tab updates and that `setPassword` deletes the stored key
- [x] 2.4 `init()` with device vaults: auto-unlock from IndexedDB, new `unreadable` status for a missing or wrong device key (design D2); verify with tests for both cases
- [x] 2.5 Migration in `init()` per design D5 (plaintext session â†’ device vault, v1 `stay` â†’ device, v1 `ask` â†’ password, v1 `stay` with a missing key â†’ password); verify with one test per path, asserting `workaddict.session` and `workaddict.vaultUnlock` are removed where specified
- [x] 2.6 Rename `passphrase.ts` to `password.ts` (min length 10, strength, mismatch) and update imports; verify with `npx tsc --noEmit` and the existing strength tests

## 3. Export and import

- [x] 3.1 `exportFile(password)` re-seals under a fresh PBKDF2 key in the v1 shape (design D4); `ExportDialog` asks for the file password twice; verify with a test that an export of a device vault imports with the file password and that the file holds no plaintext token or repository
- [x] 3.2 `ImportDialog`: no unlock-mode choice, new vault via `adopt` with a device key, merge unchanged; verify with tests for a new device, a merge conflict, a wrong file password and a pre-change v1 file

## 4. Sign-in flow

- [x] 4.1 `SignInForm`: remove the `create` step, `NewPassphraseFields` and `readOnly` during submit; checkbox "Stay signed in on this device" with one short note (design D6); verify with `LoginPage.test.tsx` that submitting shows "Checkingâ€¦", fields stay editable, and no password field appears
- [x] 4.2 `useSignIn`: check first, then `vault.create()` / add workspace; the locked password vault keeps the unlock-to-save step; verify with tests that a rejected token creates no vault and a successful one creates a device vault and opens the tracker
- [x] 4.3 Fallback when IndexedDB cannot store the key: tab-only session plus a note; verify with a test using a failing `env.keys.set`

## 5. Pages and routes

- [x] 5.1 New `SignInPage` at `#/login` (centered card, header, back link, banners for `sessionExpired`/`unreachable`, import link without a vault); signed-in users are redirected to `/`; verify with tests for each banner and the redirect
- [x] 5.2 Landing page without the form: "Sign in" button in `PublicHeader` and link in the intro; `HowItWorks` step 3 links to `/login`; remove `showSignIn` scrolling; update `landing` tests and the `StartPage.test.tsx` expectations
- [x] 5.3 `UnlockScreen`/`ProfilePicker` shown on `*` and `login`; the unlock screen has one password field and no "Stay unlocked"; the `unreadable` vault shows the "sign in again" message; verify with `profiles.test.tsx`
- [x] 5.4 `FixPage` "Change token or repository" for `from=start` and the `AuthContext` logout reasons navigate to `/login` with the values kept; verify with the existing fix-page tests updated to `/login`

## 6. Settings, menu and one-time question

- [x] 6.1 `ProfilesSection`: "Lock with a password" (device) or "Change password" / "Remove password" (password); remove the unlock mode and the migration offer; delete `MigrationNotice.tsx`; verify with `profiles.test.tsx` for both states
- [x] 6.2 Avatar menu in `Layout.tsx`: "Lock" only for password vaults; verify with a test for both states
- [x] 6.3 One-time "Keep password / Remove password" dialog after the first unlock of a migrated `ask` vault, remembered in `workaddict.passwordAsked`; verify with tests that it shows once and that "Remove password" leads to a prompt-free next start

## 7. Wording and docs

- [x] 7.1 Rename i18n keys and texts in `en.ts`/`de.ts`: passphrase â†’ password/Passwort, shorter hints, no crypto jargon (design D8); verify with `npx tsc --noEmit` (key types) and a new test that greps `src/i18n` and `src/features/help/content` for `/passphrase/i` and finds nothing
- [x] 7.2 Update help content (`help.en.ts`, `help.de.ts`, `features/help/content/*`, help topics) for the optional password, the device key and the new `#/login` page; verify with `help.test.ts` and `helpFlows.test.tsx`
- [x] 7.3 Update `SECURITY.md` threat model and `README.md` (device key, optional password, file password for exports, shared-profile caveat); verify by reading both for the points in the "Vault threat model" scenario

## 8. Styling

- [x] 8.1 `.choice-group` style for radio/checkbox groups, `.input[readonly]` safety net, centered `SignInPage` card (design D9) in `global.css`; verify in the browser in light and dark themes at 1280 px and 360 px with no default fieldset border, no grey field and no horizontal scroll

## 9. Integration checks

- [x] 9.1 `npm test`, `npm run lint` and `npm run build` pass
- [x] 9.2 Manual run in the dev server: fresh sign-in to the tracker without a password prompt; set, change and remove a password; export and then import into a cleared browser; migrate a v1 `ask` vault and a v1 `stay` vault seeded from the old version
- [x] 9.3 `openspec validate simplify-sign-in --strict` passes

## Workflow follow-up

- Archive `simplify-sign-in` after release.
- Start `github-app-sign-in` (exploration done: GitHub App, a Cloudflare Worker login helper, non-expiring user tokens, the PAT path kept as "advanced").

# profile-vault Specification

## Purpose
TBD - created by archiving change multi-profile-vault. Update Purpose after archive.

## Requirements

### Requirement: Encrypted workspace vault
The system SHALL store saved tokens and workspaces only in an encrypted vault in this browser's `localStorage`. It SHALL encrypt the vault with AES-GCM-256 and a fresh random IV on every write, under either a device key or a password key. The vault SHALL store which protection it uses, and for a password its key derivation parameters, in plaintext, and SHALL keep tokens, repository names, labels and logins encrypted. The system SHALL NOT send the vault, the password or any key to any server.

#### Scenario: Vault contents at rest
- **WHEN** a user has saved workspaces for `acme/time-data` and `globex/hours`
- **THEN** `localStorage` contains no token and no repository name in plaintext

#### Scenario: Device key at rest
- **WHEN** a vault without a password exists
- **THEN** its key is stored only as a non-extractable WebCrypto key in IndexedDB, and `localStorage` contains no key material

#### Scenario: Short passphrase
- **WHEN** the user enters a 9-character password while setting a password or a file password
- **THEN** the system refuses it and states the minimum length of 10 characters

#### Scenario: Wrong passphrase
- **WHEN** the user enters a wrong password to unlock
- **THEN** the system shows "Wrong password" and the vault stays locked and unchanged

### Requirement: Creating the vault
When the user signs in with "Stay signed in on this device" and no vault exists, the system SHALL first check the token and repository and, only when the check succeeds, SHALL create the vault with a device key, save the workspace and open it. The system SHALL NOT ask for a password or an unlock mode while creating the vault.

#### Scenario: First saved sign-in
- **WHEN** a user without a vault signs in to `acme/time-data` with "Stay signed in on this device" checked and the check succeeds
- **THEN** the system creates the vault with one workspace and opens the tracker without any further step

#### Scenario: Check fails before saving
- **WHEN** a user without a vault submits a token that GitHub rejects with "Stay signed in on this device" checked
- **THEN** no vault is created and the app goes to the fix page

#### Scenario: Sign-in without saving
- **WHEN** a user signs in without "Stay signed in on this device"
- **THEN** no vault is created or changed and the session lasts for this tab only

### Requirement: Shared unlock across tabs
For a vault with a password, an unlocked tab SHALL share the unlocked state with other Workaddict tabs on the same device, so that a new tab opened while another is unlocked does not ask for the password. Changes to the vault in one tab SHALL be visible in all open tabs without a reload. Vault writes from different tabs SHALL NOT overwrite each other's changes when the browser supports Web Locks.

#### Scenario: New tab while unlocked
- **WHEN** one tab is unlocked with the password and the user opens a second tab
- **THEN** the second tab is unlocked without a password prompt

#### Scenario: Workspace added in another tab
- **WHEN** the user adds `globex/hours` in tab A
- **THEN** the workspace switcher in tab B lists `globex/hours` without a reload

### Requirement: Lock
When the vault has a password, the system SHALL provide a "Lock" action that removes the key from every open tab, ends the workspace sessions in all tabs, and shows the unlock screen. Tab-only sessions SHALL NOT be affected by Lock. Without a password, the system SHALL NOT offer "Lock".

#### Scenario: Lock from the menu
- **WHEN** the user of a vault with a password clicks "Lock" with two tabs open on two workspaces
- **THEN** both tabs show the unlock screen and opening the app again asks for the password

#### Scenario: No lock without a password
- **WHEN** the user of a vault without a password opens the avatar menu
- **THEN** the menu offers no "Lock"

### Requirement: Unlock screen
When the vault has a password and is locked, the app SHALL show an unlock screen with a single password field and an "Unlock" button, a "Forgot password?" action, an "Import workspaces" action and a "Sign in without saving" link. The unlock screen SHALL NOT show repository names, an unlock mode or a "Stay unlocked" option.

#### Scenario: Locked start page
- **WHEN** a user with a locked vault opens the app
- **THEN** the unlock screen is shown instead of the landing content, with one password field and no repository name

### Requirement: Workspaces and tokens
A workspace SHALL consist of a data repository (`owner/name`), its branch, a name the user can change in Settings (default `owner/name`, kept encrypted in the vault), and a reference to a stored token. A token SHALL be stored once and MAY be referenced by several workspaces. For each token the system SHALL store the GitHub login it belongs to, and its kind (classic or fine-grained). A repository SHALL appear in at most one workspace.

#### Scenario: Renaming a workspace
- **WHEN** the user renames `globex/hours` to "Globex client" in Settings
- **THEN** the switcher and the top bar show "Globex client", and an empty name shows `globex/hours` again

#### Scenario: Two repositories with one token
- **WHEN** the user adds `acme/time-data` and `acme/other-data` with the same fine-grained token
- **THEN** the vault holds one token and two workspaces referencing it

#### Scenario: Adding an existing repository
- **WHEN** the user adds `acme/time-data` and a workspace for it already exists
- **THEN** the system switches to the existing workspace and offers to replace its token instead of creating a duplicate

### Requirement: Adding a project
The signed-in app SHALL offer "+ Add workspace", which opens a page with three ways to add a workspace: "Existing data repository" (selected by default), "Set up a new data repository" and "I have an invite link".

"Existing data repository" SHALL show the repository field and the token field from the sign-in form. When the vault holds a token that is not rejected and belongs to the repository's owner, or is a classic token, the page SHALL offer "Use your token for <owner>" as the default and "Enter a new token" as the alternative. The check SHALL be the same as for sign-in. On success the workspace SHALL be saved and the tab SHALL switch to it. On failure the app SHALL go to the fix page.

"Set up a new data repository" SHALL explain in one sentence that the wizard guides through creating the repository on GitHub and SHALL link to the setup wizard at `#/setup`. The app SHALL NOT create repositories itself.

"I have an invite link" SHALL show a field that accepts an invite link or `owner/name` and an "Open invite" button that opens the join flow for that repository, keeping `kind=user` from the link. Input that is neither SHALL show an inline error and SHALL NOT navigate.

The form on this page and on "Replace token" SHALL be shown in a card with inner padding and the width of the sign-in card; fields and buttons SHALL NOT touch the card border.

#### Scenario: Reusing a token
- **WHEN** a user with a token for `acme` adds `acme/other-data` and keeps "Use your token for acme"
- **THEN** the system checks access with that token and, on success, opens `acme/other-data` without asking for a token

#### Scenario: Other organization
- **WHEN** the user adds `globex/hours` and the vault holds only fine-grained tokens for `acme`
- **THEN** the page asks for a new token and offers no reuse

#### Scenario: Reused token lacks access
- **WHEN** the reused `acme` token cannot access `acme/other-data`
- **THEN** the app shows the fix page for that error, and "Change token or repository" returns to the add page with "Enter a new token" selected

#### Scenario: Start a new data repository
- **WHEN** a signed-in user opens "+ Add workspace" and chooses "Set up a new data repository"
- **THEN** the page offers a link to the setup wizard, and following it opens `#/setup` while the current workspace stays signed in

#### Scenario: Open an invite link
- **WHEN** the user chooses "I have an invite link", pastes `https://workaddict.me/#/join?repo=ben/time-data&kind=user` and clicks "Open invite"
- **THEN** the app opens `#/join?repo=ben/time-data&kind=user`

#### Scenario: Invalid invite input
- **WHEN** the user enters `not a repo` as invite link and clicks "Open invite"
- **THEN** the field shows an error and the page stays open

#### Scenario: Form card layout
- **WHEN** the add page or the replace-token page is shown on a desktop or a 375px wide screen
- **THEN** the form card has inner padding, is at most as wide as the sign-in card, and no field or button touches its border

### Requirement: Workspace switcher
The avatar menu SHALL list all workspaces by label, mark the workspace active in this tab, and switch to another workspace with one click and no confirmation. A switch SHALL open the selected workspace's data on the tracker page, SHALL discard the previous workspace's loaded data from memory, and SHALL keep the content cache that is addressed by blob SHA. When the menu opens, the system SHALL check each other workspace for a running timer of the user and SHALL mark such workspaces with a timer indicator. A failed check SHALL show no indicator. Workspaces with a rejected token SHALL be marked "Token rejected".

#### Scenario: One-click switch
- **WHEN** the user on `acme/time-data` clicks `globex/hours` in the avatar menu
- **THEN** the tracker shows `globex/hours` data without asking for a token or confirmation

#### Scenario: Timer running in another workspace
- **WHEN** the user has a running timer in `acme/time-data` and opens the menu while on `globex/hours`
- **THEN** `acme/time-data` shows the timer indicator

### Requirement: Per-tab active workspace
Each tab SHALL have its own active workspace, which survives a reload of that tab. A tab opened without an active workspace SHALL open the most recently used workspace. Switching in one tab SHALL NOT change the workspace shown in other tabs.

#### Scenario: Two projects side by side
- **WHEN** tab A shows `acme/time-data` and the user switches tab B to `globex/hours`
- **THEN** tab A still shows `acme/time-data`, and reloading tab A keeps `acme/time-data`

#### Scenario: New tab
- **WHEN** the user last switched to `globex/hours` and opens a new tab
- **THEN** the new tab opens `globex/hours`

### Requirement: Removing a workspace
The avatar menu and Settings SHALL offer "Remove this workspace". After confirmation it SHALL delete the workspace and, when no other workspace references the token, the token. When the removed workspace is active, the tab SHALL switch to the most recently used remaining workspace, or show the workspace picker when none is left.

#### Scenario: Remove last workspace of a token
- **WHEN** the user removes `globex/hours`, the only workspace using the globex token
- **THEN** the vault no longer contains that token

### Requirement: Workspace picker
When the vault is unlocked and the tab has no workspace to open (all tokens rejected, the last workspace removed, or the active workspace was removed elsewhere), the start page SHALL show the workspaces with their status, "+ Add workspace", "Import workspaces" and "Sign in without saving".

#### Scenario: All tokens rejected
- **WHEN** the only stored token is rejected by GitHub
- **THEN** the workspace picker lists its workspaces marked "Token rejected", each leading to the fix page with "Replace token for this workspace"

### Requirement: Export workspaces
Settings SHALL offer "Export workspaces", which asks for a file password (entered twice, at least 10 characters) and downloads the workspaces encrypted with it as a JSON file named `workaddict-workspaces-<YYYY-MM-DD>.json`. The file password SHALL be independent of the vault's protection. The export SHALL state that anyone with the file and its password gets the user's access, and that the file is useless without the password.

#### Scenario: Export
- **WHEN** a user whose vault has no password exports with the file password "blue river lamp"
- **THEN** a file downloads that contains no plaintext token or repository name and that the import on another device accepts with "blue river lamp"

#### Scenario: File passwords differ
- **WHEN** the user enters two different file passwords
- **THEN** nothing is downloaded and the dialog says the passwords do not match

### Requirement: Import workspaces
The system SHALL import an exported file after the user enters the file's password. Without a vault on the device, the file's workspaces SHALL become a new vault protected by a device key, without asking for an unlock mode. With an unlocked vault, workspaces SHALL be merged by repository (case-insensitive): new repositories are added, and for a repository with a different token the user chooses per repository whether to keep this device's token or use the imported one. The vault's protection SHALL stay unchanged. Files exported by earlier versions SHALL be accepted. Files with an unknown format or a newer format version SHALL be refused with a message.

#### Scenario: Import on a new device
- **WHEN** a user without a vault imports a file with the correct password
- **THEN** the device holds the same workspaces without a password and opens the most recently used one

#### Scenario: Merge with a conflict
- **WHEN** both the device and the file have `acme/time-data` with different tokens, and the file adds `globex/hours`
- **THEN** the user is asked which `acme/time-data` token to keep, and `globex/hours` is added

#### Scenario: Wrong file passphrase
- **WHEN** the file's password is wrong
- **THEN** the import is refused and the local vault is unchanged

#### Scenario: File from an earlier version
- **WHEN** the user imports a file exported before this change with its passphrase
- **THEN** the import succeeds

### Requirement: Migration of remembered plaintext sessions
When a session remembered by an earlier version exists in plaintext in `localStorage` and no vault exists, the system SHALL sign in from it, SHALL move it into a new vault protected by a device key without asking, and SHALL then delete the plaintext session. When IndexedDB is unavailable, the system SHALL keep the plaintext session until a later visit can move it. The system SHALL NOT write new plaintext sessions to `localStorage`.

#### Scenario: Accept migration
- **WHEN** a user with a remembered plaintext session opens the app
- **THEN** the vault holds the workspace, the plaintext key `workaddict.session` is gone from `localStorage`, the user stays signed in, and no dialog asks for anything

#### Scenario: Ignore migration
- **WHEN** a user with a remembered plaintext session opens the app in a browser where IndexedDB cannot store a key
- **THEN** the app keeps working with the plaintext session and tries to move it again on the next visit

### Requirement: Optional password
Settings SHALL offer "Lock with a password" for a vault without a password, described as meant for shared computers. Setting a password SHALL ask for it twice (at least 10 characters), SHALL say that it cannot be recovered and that forgetting it means signing in again, SHALL re-encrypt the vault under a key derived with PBKDF2-SHA256 (at least 600,000 iterations, random salt), and SHALL delete the device key. With a password, the app SHALL ask for it whenever no open tab is unlocked.

#### Scenario: Password set
- **WHEN** the user sets the password "blue river lamp" and later closes all tabs and opens the app again
- **THEN** the unlock screen asks for the password before any workspace is shown

### Requirement: Change or remove password
For a vault with a password, Settings SHALL offer "Change password" and "Remove password", each requiring the current password. Changing SHALL re-encrypt the vault under the new password with a new salt; other tabs SHALL stay unlocked. Removing SHALL re-encrypt the vault under a new device key, after which the app no longer asks for a password.

#### Scenario: Password changed
- **WHEN** the user changes the password
- **THEN** the old password no longer unlocks the vault

#### Scenario: Password removed
- **WHEN** the user removes the password with the correct current password and then reopens the app
- **THEN** the app opens the most recently used workspace without asking for a password

### Requirement: Reset after forgotten password
"Forgot password?" SHALL explain that the password cannot be recovered and SHALL offer "Reset workspaces", which after confirmation deletes the vault, any stored key, the legacy remembered session and the cached repository data on this device, and shows the sign-in page. It SHALL state that nothing on GitHub changes.

#### Scenario: Reset
- **WHEN** the user confirms "Reset workspaces"
- **THEN** `localStorage` no longer contains the vault, the IndexedDB key and blob cache are empty, and the sign-in page is shown

### Requirement: Migration of passphrase vaults
Vaults created by earlier versions SHALL keep working. A vault in "Stay unlocked on this device" mode SHALL be re-encrypted under a device key at the next start without asking, and its passphrase SHALL no longer be needed. A vault in "Ask on every visit" mode SHALL keep its passphrase as the password. After its first unlock, the app SHALL ask once whether to keep asking for the password or remove it.

#### Scenario: Stay-unlocked vault
- **WHEN** a user whose vault was in "Stay unlocked on this device" mode opens the app after the update
- **THEN** the app opens their workspace without a prompt, and Settings shows the vault without a password

#### Scenario: Ask-on-every-visit vault keeps the password
- **WHEN** a user whose vault was in "Ask on every visit" mode unlocks it after the update and chooses "Keep password"
- **THEN** the app keeps asking for the password on later visits and does not ask the question again

#### Scenario: Ask-on-every-visit vault drops the password
- **WHEN** the same user chooses "Remove password" instead
- **THEN** the vault is re-encrypted under a device key and later visits open without a prompt

### Requirement: Device key lost
When a vault without a password exists but its device key is missing or cannot decrypt it (for example after the browser cleared IndexedDB only), the system SHALL show the sign-in page with a message that the saved workspaces on this device could not be opened and the user needs to sign in again. Signing in with "Stay signed in on this device" SHALL replace the unreadable vault.

#### Scenario: Key cleared
- **WHEN** IndexedDB was cleared but the vault in `localStorage` remains
- **THEN** the sign-in page explains that the user needs to sign in again, and after a saved sign-in the device holds a new readable vault

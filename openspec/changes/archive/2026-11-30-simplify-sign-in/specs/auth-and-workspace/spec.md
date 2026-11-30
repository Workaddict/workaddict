## MODIFIED Requirements

### Requirement: Session persistence
The sign-in form SHALL offer "Stay signed in on this device" (checked by default). When it is checked, the system SHALL save the token and repository in the encrypted workspace vault defined in the `profile-vault` capability, after the check succeeds. When it is unchecked, the system SHALL store them in `sessionStorage` for this tab only. The system SHALL NOT write tokens to `localStorage` in plaintext. The option SHALL carry one short note that it is not meant for shared computers.

#### Scenario: Saved workspace
- **WHEN** a user who signed in with "Stay signed in on this device" reopens the app in a new browser session
- **THEN** the system opens the workspace without asking for the token, and asks for the password only when the user has set one

#### Scenario: Tab-only session
- **WHEN** a user who signed in without "Stay signed in on this device" closes the tab and reopens the app
- **THEN** the system shows the start page, or the unlock screen when a vault with a password exists

#### Scenario: Stored token revoked
- **WHEN** the app opens a saved workspace whose token GitHub now rejects, or GitHub rejects it during use
- **THEN** the system keeps the vault, marks the token "Token rejected" on every workspace using it, and shows the workspace picker

#### Scenario: Tab-only token revoked
- **WHEN** GitHub rejects the token of a tab-only session
- **THEN** the system clears the tab's credentials and shows the sign-in page with a "session expired" message

#### Scenario: Shared-device notice
- **WHEN** the user views the sign-in form
- **THEN** the "Stay signed in on this device" option shows one short note that it is not meant for shared computers, and no mention of a password or encryption

### Requirement: Logout
The system SHALL replace the single logout action with: "Lock" (defined in `profile-vault`, only for a vault with a password), "Sign out" for tab-only sessions, which removes the tab's token and clears cached data belonging to the session, "Remove this workspace", and "Forget all workspaces on this device" in Settings. "Forget all workspaces on this device" SHALL, after confirmation, remove the vault, the stored key, any plaintext session, the tab session and all cached repository data, and SHALL show the start page in every open tab.

#### Scenario: Tab-only sign out
- **WHEN** a user in a tab-only session clicks "Sign out"
- **THEN** the system removes the tab's credentials and cached data and shows the start page

#### Scenario: Forget all
- **WHEN** the user confirms "Forget all workspaces on this device"
- **THEN** no token remains in `localStorage`, `sessionStorage` or IndexedDB, the blob cache is empty, and every open tab shows the start page

## ADDED Requirements

### Requirement: Sign-in page
The logged-out app SHALL provide a sign-in page at `#/login` that shows only the sign-in form in one centered card, with the page header (logo, language switch, theme toggle) and a link back to the start page. Session-expired and offline banners SHALL appear in the card. Sign-in errors SHALL go to the fix page, whose "Change token or repository" returns to `#/login` with the values filled in.

#### Scenario: Open the sign-in page
- **WHEN** a logged-out visitor opens `#/login` on a 1280 px wide screen
- **THEN** the sign-in card is centered, fully visible without scrolling, and no landing content is shown

#### Scenario: Card contents
- **WHEN** a visitor without a vault opens `#/login`
- **THEN** the card shows, in this order, a heading, the repository field, the token field with a link to the token help, "Stay signed in on this device", the submit button, a link to the setup wizard and "Import workspaces"

#### Scenario: Back from the fix page
- **WHEN** a sign-in from `#/login` fails and the user clicks "Change token or repository" on the fix page
- **THEN** `#/login` opens with the repository and token filled in

#### Scenario: Session expired
- **WHEN** GitHub rejects the token of a tab-only session
- **THEN** the app opens `#/login` with the "session expired" banner inside the card

#### Scenario: Signed-in user opens the sign-in page
- **WHEN** a signed-in user opens `#/login`
- **THEN** the app shows their workspace instead

### Requirement: Sign-in form layout
The sign-in form SHALL NOT show any field as a greyed-out read-only box during sign-in. Each option SHALL carry at most one short hint. Radio and checkbox groups SHALL use the app's own styling, not the browser's default frame. While the check runs, the submit button SHALL say what is happening ("Checking…") and SHALL be disabled.

#### Scenario: Submitting
- **WHEN** the user submits the sign-in form
- **THEN** the fields stay visually unchanged, the button reads "Checking…" and is disabled until the check ends

#### Scenario: Dark theme
- **WHEN** the user views the sign-in form in the dark theme
- **THEN** no field or group shows a light grey background or a default browser border

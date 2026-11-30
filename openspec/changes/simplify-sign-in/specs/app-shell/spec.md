## MODIFIED Requirements

### Requirement: Navigation
The system SHALL provide navigation to the pages Tracker, Statistics, Projects & Tags, and Settings, show the current user's avatar with a menu containing the workspace switcher, "+ Add workspace", "Help" (which opens the help overlay, see the `help-center` capability), "Lock" (for workspace sessions whose vault has a password) or "Sign out" (for tab-only sessions), show the name of the open workspace in the top bar between the theme toggle and the avatar, where it opens the same menu and is briefly highlighted after a switch, and keep a running timer visible on every page.

#### Scenario: Timer visible everywhere
- **WHEN** a timer is running and the user navigates to Statistics
- **THEN** the elapsed time and a stop button remain visible in the header

#### Scenario: Current workspace in the top bar
- **WHEN** the user switches from `acme/time-data` to `globex/hours`
- **THEN** the top bar shows `globex/hours` next to the avatar and highlights it briefly, and clicking it opens the workspace switcher

#### Scenario: Avatar menu with workspaces
- **WHEN** a user with three saved workspaces and a password opens the avatar menu
- **THEN** the menu shows the three workspaces with the active one marked, "+ Add workspace", "Help", Settings and "Lock"

#### Scenario: Avatar menu without a password
- **WHEN** a user with saved workspaces and no password opens the avatar menu
- **THEN** the menu shows the workspaces, "+ Add workspace", "Help" and Settings, and no "Lock"

#### Scenario: Help from the avatar menu
- **WHEN** a user clicks "Help" in the avatar menu
- **THEN** the menu closes and the help overlay opens

### Requirement: Settings page
The system SHALL provide a settings page showing the connected data repository, the logged-in user and their role, language, theme and time format (24-hour or 12-hour) selection, the "Time zone" section (see the `time-zone` capability), the "Stop timer when I close the page" setting for this device, the "Help & guide" section, the "Team & roles" section, the JSON backup download, the Clockify import entry point and the "Shift entry times" action for team leaders, the "Workspaces" section, and an "About" section. The "Help & guide" section SHALL offer the "Expert mode" switch (see the `contextual-hints` capability), "Restart tour", "Show tips again" (see the `guided-tour` capability) and a link to the help center, and SHALL be shown for every role and in demo mode. The "Workspaces" section SHALL list the saved workspaces with a "Remove" action each, and SHALL offer "Lock with a password" when the vault has no password or "Change password" and "Remove password" when it has one, "Export workspaces", "Import workspaces" and "Forget all workspaces on this device"; in a tab-only session it SHALL offer "Sign out" and saving the current session as a workspace instead. The "Stop timer when I close the page" setting SHALL be on by default, SHALL be remembered on the device, and SHALL explain that the question appears when the app is opened again and that other devices keep showing the timer as running until then. The time format SHALL default to 24-hour and SHALL be remembered on the device. The "About" section SHALL show the app version, the credit "Made by Benedikt Lehner" with the name linking to `https://github.com/BenediktLehner`, and links to the GitHub project (`https://github.com/Workaddict/workaddict`), its issues, and its security policy, opening in a new tab; it SHALL be shown for every role and in demo mode.

#### Scenario: Open settings
- **WHEN** a team leader opens Settings
- **THEN** the page shows `owner/name` of the data repository, the logged-in login with the role "Team leader", and the language, theme, time format, time zone, stop-on-close, help & guide, team & roles, backup, Clockify import, shift entry times, workspaces, and about controls

#### Scenario: Help & guide section
- **WHEN** any user, including a demo user, opens Settings
- **THEN** the "Help & guide" section shows the Expert mode switch (off by default), "Restart tour", "Show tips again" and a link to the help center

#### Scenario: Workspaces section
- **WHEN** a user with saved workspaces and no password opens Settings
- **THEN** the "Workspaces" section lists the workspaces and offers "Lock with a password", export, import and forget all, and no unlock mode

#### Scenario: Workspaces section with a password
- **WHEN** a user with a password opens Settings
- **THEN** the "Workspaces" section offers "Change password" and "Remove password" instead of "Lock with a password"

#### Scenario: Stop-on-close setting
- **WHEN** a user opens Settings on a device where they never changed the setting
- **THEN** "Stop timer when I close the page" is on, and turning it off is remembered on that device after a reload

#### Scenario: Time format setting
- **WHEN** a user opens Settings on a device where they never changed the time format
- **THEN** "24-hour" is selected, and choosing "12-hour" is remembered on that device after a reload

#### Scenario: Worker opens settings
- **WHEN** a worker opens Settings
- **THEN** the page shows the role "Worker" and no Clockify import or shift entry times action

#### Scenario: About section
- **WHEN** any user, including a demo user, opens Settings
- **THEN** the "About" section shows the app version, "Made by Benedikt Lehner", and links to the GitHub project, its issues, and its security policy

### Requirement: Security policy
The repository SHALL contain a `SECURITY.md` that explains how to report a vulnerability privately, which version is supported, and the app's threat model (tokens held in browser storage, encrypted in the workspace vault or tab-only, what the device key, the optional password and the export file's password protect against and that they do not protect against script running in the app, against someone using the same browser profile when no password is set, or against a weak password, roles enforced by the app only, what the Content Security Policy and frame protection cover). The README SHALL link to it from a security section.

#### Scenario: Researcher finds a vulnerability
- **WHEN** someone opens the repository's security policy
- **THEN** they find a private reporting channel and do not need to open a public issue

#### Scenario: Vault threat model
- **WHEN** someone reads the threat model
- **THEN** it states that saved tokens are encrypted at rest with a non-extractable device key or with the user's optional password, that exports are encrypted with a file password, that without a password anyone using the same browser profile can open the workspaces, that an unlocked app holds tokens in memory, and that XSS protection relies on the Content Security Policy

### Requirement: Consistent German terminology
The German interface SHALL use one term per concept on every page and in every dialog, and the German static guides SHALL use "Label" where they describe Workaddict's own features:
- "Label"/"Labels" for tags ("Tag" SHALL NOT be used for tags, because it reads as a calendar day). An exception is text that names Clockify's own tag feature, which SHALL say that Clockify tags become labels.
- "Owner" for repository admins and GitHub organization owners ("Besitzer" SHALL NOT be used).
- "Teamleitung" for the team leader role.
- "Benutzer" for accounts ("Nutzer" SHALL NOT be used).
- "Passwort" for the optional vault password and the export file's password ("Passphrase" SHALL NOT be used; the English interface SHALL say "password").

Questions SHALL use German word order. Button labels SHALL use the infinitive form ("Starten", "Stoppen").

#### Scenario: Statistics grouped by label
- **WHEN** a user with German selected opens the statistics page
- **THEN** the grouping reads "Nach Label", and no heading or column uses "Tag" for tags

#### Scenario: Owner role in settings
- **WHEN** an owner with German selected opens the team and roles section
- **THEN** their role is shown as "Owner", matching the help texts that refer to GitHub owners

#### Scenario: Timer buttons
- **WHEN** a user with German selected views the timer
- **THEN** the buttons read "Starten" and "Stoppen"

#### Scenario: No passphrase wording
- **WHEN** a user with either language opens the unlock screen, Settings, the export and import dialogs, or the help pages
- **THEN** no text contains "Passphrase" or "passphrase"

# app-shell Specification

## Purpose
TBD - created by archiving change build-time-tracker-mvp. Update Purpose after archive.

## Requirements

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

### Requirement: Static-hosting compatible routing
The system SHALL use hash-based routes so that every page URL works when opened directly or reloaded on GitHub Pages.

#### Scenario: Reload on stats page
- **WHEN** the user reloads the browser on the Statistics page
- **THEN** the Statistics page loads without a 404

### Requirement: Bilingual interface
The system SHALL provide the full UI in English and German, select the language from the browser settings on first visit, and let the user switch language at any time, including on the login page before signing in, with the choice remembered on that device; dates, numbers, and durations SHALL be formatted for the active language.

#### Scenario: German browser
- **WHEN** a user with browser language `de-DE` opens the app for the first time
- **THEN** the UI is shown in German

#### Scenario: Switch language
- **WHEN** the user switches the language to English in settings
- **THEN** all UI text changes to English immediately and stays English on the next visit

#### Scenario: Switch language on login page
- **WHEN** a user who is not logged in selects German in the language switch on the login page
- **THEN** the login page, including the token help, is shown in German immediately, and the app stays German after logging in and on the next visit

### Requirement: Responsive clean design
The system SHALL be usable on screens from 320 px wide to desktop and SHALL NOT scroll horizontally at any width in that range, in every supported language and while a timer is running. Navigation labels SHALL stay on one line, and the header's running-timer elapsed time and stop button SHALL stay fully visible at every width. Controls SHALL be touch-friendly on mobile, form fields SHALL NOT cause the browser to zoom in when focused on phones, and fixed navigation SHALL clear the device's safe areas. Every form field, including native date and time fields, SHALL stay within its layout cell, SHALL have the same height and text alignment as text fields, and fields in the same row SHALL have their labels at the same height. On phones, rows of form actions SHALL wrap or stack instead of cutting off their content. The system SHALL support light and dark themes following the system setting with a manual override.

#### Scenario: Phone layout
- **WHEN** the app is opened on a 375 px wide screen
- **THEN** navigation collapses into a mobile layout and all pages are usable without horizontal scrolling

#### Scenario: Narrowest phone in German
- **WHEN** the start page and every app page are opened in German on a 320 px wide screen
- **THEN** no page scrolls horizontally and no button text extends outside its button

#### Scenario: Tablet width with a running timer
- **WHEN** a timer is running and the app is opened in German at any width between 721 px and 1100 px
- **THEN** the page does not scroll horizontally, the navigation labels are each on one line, and the header shows the full elapsed time and the stop button

#### Scenario: No zoom on focus
- **WHEN** a user on an iPhone taps a text field, date or time field, or select in the app or on the start page
- **THEN** the browser does not zoom the page in

#### Scenario: Bottom navigation on a phone with a home indicator
- **WHEN** the app is opened on a phone with a bottom safe-area inset
- **THEN** the bottom navigation's icons and labels sit fully above the inset

#### Scenario: Dark mode
- **WHEN** the operating system uses a dark color scheme and the user has not chosen a theme
- **THEN** the app renders in its dark theme

#### Scenario: Native date field on iPhone
- **WHEN** the manual entry form is opened in Safari on an iPhone at 375 px
- **THEN** the date field ends inside its own cell without overlapping the next field, has the same height as the time fields, and its value is left-aligned like other fields

#### Scenario: Manual entry form on a phone
- **WHEN** an editor opens the manual entry form on a 320 px or 375 px wide screen
- **THEN** the date field takes the full width on its own row, start and end (or duration) sit side by side on the row below with labels at the same height, and the member picker and the submit button each take the full width, one under the other, with the selected member's name fully readable or ellipsized inside the picker

#### Scenario: Manual entry form on desktop
- **WHEN** the manual entry form is opened at 1024 px or wider
- **THEN** date, start, and end sit in one row, and the member picker and submit button sit in one row aligned to the right

#### Scenario: Stop dialog on a phone
- **WHEN** a team leader opens the dialog to stop another member's timer on a 320 px wide screen
- **THEN** its date and time fields stay within the dialog and are laid out like the manual entry form

### Requirement: Content Security Policy
The system SHALL ship a Content Security Policy that restricts scripts to the app's own origin and network connections to the GitHub API and Clockify's API hosts (`*.clockify.me`). The policy SHALL require Trusted Types for script sinks (`require-trusted-types-for 'script'`) and SHALL allow no Trusted Types policies except ones a bundled library is shown to need, each named explicitly. The policy SHALL NOT allow inline styles unless a bundled library is shown to need them, and the build configuration SHALL name that library.

#### Scenario: Blocked foreign request
- **WHEN** any code attempts to send a request to a host other than `api.github.com` or a `clockify.me` subdomain
- **THEN** the browser blocks the request

#### Scenario: Clockify import request
- **WHEN** the Clockify import sends a request to `https://api.clockify.me`
- **THEN** the browser allows the request

#### Scenario: Injected HTML string
- **WHEN** any code in the production build assigns a plain string to `innerHTML` or a script's `src`
- **THEN** the browser blocks the assignment

#### Scenario: App works under the policy
- **WHEN** a user opens every page, exports PDF and Excel, and runs the Clockify import in the production build
- **THEN** the browser console shows no CSP or Trusted Types violations

### Requirement: GitHub Pages deployment
The repository SHALL contain a GitHub Actions workflow that, on every push to `main`, installs dependencies, checks production dependencies for known vulnerabilities, runs tests, builds the app, and deploys it to GitHub Pages, failing the deployment if tests fail or a production dependency has a known vulnerability of high or critical severity. The workflow SHALL reference every action by full commit SHA, SHALL NOT persist the checkout credentials, and SHALL grant Pages and OIDC write permissions only to the deploy job.

#### Scenario: Successful push
- **WHEN** a commit with passing tests is pushed to `main`
- **THEN** the new version is live on the GitHub Pages URL after the workflow completes

#### Scenario: Failing tests
- **WHEN** a commit with a failing test is pushed to `main`
- **THEN** the workflow fails and the previously deployed version stays live

#### Scenario: Vulnerable dependency
- **WHEN** `npm audit` reports a high-severity advisory for a production dependency
- **THEN** the workflow fails before building and the previously deployed version stays live

#### Scenario: Pinned actions
- **WHEN** the workflow file is inspected
- **THEN** every `uses:` line references a 40-character commit SHA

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

### Requirement: One-click theme toggle
The system SHALL show a theme toggle button in the header and on the login page that switches between light and dark theme with one click. The button SHALL show the theme it switches to, SHALL remember the choice on the device, and, when the current preference is "System", SHALL switch to the opposite of the currently rendered theme. Settings SHALL keep the choice of "System", "Light", and "Dark".

#### Scenario: Toggle from system dark
- **WHEN** the preference is "System", the OS uses a dark scheme, and the user clicks the toggle
- **THEN** the app switches to the light theme and the preference becomes "Light"

#### Scenario: Toggle remembered
- **WHEN** the user switches to dark with the toggle and reloads the page
- **THEN** the app renders in the dark theme

#### Scenario: Back to system
- **WHEN** the user selects "System" in Settings after using the toggle
- **THEN** the theme follows the OS setting again

### Requirement: Frame protection
The system SHALL NOT render the application when it is loaded inside a frame, and SHALL instead show a short message with a link that opens the app in its own tab.

#### Scenario: Embedded by another site
- **WHEN** another website loads the app in an `iframe`
- **THEN** the frame shows only the message and link, and no login form or data

#### Scenario: Top-level visit
- **WHEN** the user opens the app URL directly
- **THEN** the app renders normally

### Requirement: Dependency updates
The repository SHALL configure automated dependency update pull requests for npm packages and GitHub Actions at least weekly, with a waiting period of at least 7 days after a release before it is proposed.

#### Scenario: New dependency release
- **WHEN** a new version of a dependency is published
- **THEN** an update pull request is opened no earlier than 7 days after the release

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

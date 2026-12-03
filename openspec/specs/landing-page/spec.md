# landing-page Specification

## Purpose
TBD - created by archiving change landing-page-and-about. Update Purpose after archive.

## Requirements

### Requirement: Short intro on the start page
The logged-out start page SHALL show a short intro with a headline saying that Workaddict is free time tracking where the user's data stays theirs ("Free time tracking. Your data stays yours."), one sentence of description, and three short facts: it is free with no paid plans, it is open source with a link to the source code on GitHub (`https://github.com/Workaddict/workaddict`), and entries stay in the user's own private GitHub repository. The intro SHALL offer a primary "Try the demo" button that starts the demo session, the "Demo with tour" button defined by the `guided-tour` capability, a secondary "Set up for free" button that opens the setup wizard at `#/setup`, and a "Sign in" link for returning users that opens the sign-in page at `#/login`. Neither the setup button's label nor its icon SHALL refer to teams only, because the wizard also offers a solo path. The intro SHALL NOT contain marketing elements such as product screenshots or mockups, comparison claims against other products, or requests to star the repository. The page header SHALL keep the language switch and the theme toggle and SHALL add a "Sign in" button that opens `#/login`. The start page SHALL NOT contain the sign-in form.

#### Scenario: First visit
- **WHEN** a logged-out visitor opens the app
- **THEN** the page shows the headline "Free time tracking. Your data stays yours.", one sentence of description, the three facts, "Try the demo", "Demo with tour", "Set up for free" and a "Sign in" link, and no sign-in form

#### Scenario: Start demo from intro
- **WHEN** the visitor clicks "Try the demo" in the intro
- **THEN** the demo session starts and the tracker page is shown, with nothing saved

#### Scenario: Start setup from intro
- **WHEN** the visitor clicks "Set up for free" in the intro
- **THEN** the setup wizard opens at `#/setup` and asks whether it is for one person or a team

#### Scenario: Sign in from the start page
- **WHEN** the visitor clicks "Sign in" in the header or in the intro
- **THEN** the sign-in page opens at `#/login` and its first field has focus

#### Scenario: German intro
- **WHEN** a visitor with German selected opens the start page
- **THEN** the headline reads "Kostenlose Zeiterfassung. Deine Daten bleiben bei dir.", the buttons read "Demo ausprobieren" and "Kostenlos einrichten", and the header button reads "Anmelden"

#### Scenario: Open source link
- **WHEN** the visitor clicks "Read the code on GitHub"
- **THEN** the project repository opens in a new tab

#### Scenario: Desktop layout
- **WHEN** a visitor opens the start page on a 1280 px wide screen
- **THEN** the intro is visible without scrolling and the "Sign in" button is visible in the header

#### Scenario: Tall sign-in card keeps the intro in view
- **WHEN** a visitor on a 1280 px wide screen opens the start page after a failed sign-in
- **THEN** the start page shows the intro at the top, because sign-in diagnoses are shown on the fix page and the sign-in card lives at `#/login`

### Requirement: Benefit highlights
Below the intro, the start page SHALL show seven short benefit highlights, each with an icon, a title, and one sentence: no cost and no server, data in the user's own private repository with full history, team roles and the live team view, a timer that syncs across devices, statistics and exports (PDF, Excel, OpenDocument, CSV), the Clockify import, and the optional AI agents in the browser (beta). The Clockify import highlight SHALL link to the Clockify import guide in the current UI language (`./import-from-clockify/` for English, `./de/import-from-clockify/` for German), opening in the same tab.

#### Scenario: Highlights visible
- **WHEN** a visitor scrolls below the intro
- **THEN** the page shows the seven benefit highlights, including the Clockify import and the exports

#### Scenario: Import guide link
- **WHEN** a visitor with German selected clicks the guide link in the Clockify import highlight
- **THEN** the German import guide `de/import-from-clockify/` opens in the same tab

### Requirement: How it works steps
Below the highlights, the start page SHALL explain the setup in three numbered steps: create a private GitHub repository, install the Workaddict app for it, and sign in with GitHub so the app sets up the repository. Builds without the GitHub App SHALL instead describe creating a fine-grained token and signing in with it. Step 1 SHALL offer a link that opens the setup wizard, step 2 SHALL offer a link that opens the token help page at `#/token-help` in a new tab, and step 3 SHALL offer a "Go to sign-in" link that opens the sign-in page at `#/login`. All three step links SHALL look alike. Below the steps, a separate note SHALL tell members who received an invite link to open that link.

#### Scenario: Open token help from steps
- **WHEN** the visitor clicks the token help link in the "How it works" steps
- **THEN** the token help page opens at `#/token-help` in a new tab

#### Scenario: Open setup wizard from steps
- **WHEN** the visitor clicks the setup wizard link in the "How it works" steps
- **THEN** the setup wizard opens at `#/setup`

#### Scenario: Go to sign-in from steps
- **WHEN** the visitor clicks "Go to sign-in" in step 3
- **THEN** the sign-in page opens at `#/login` and its first field has focus

### Requirement: Start page footer
The start page SHALL end with a footer that contains a link to the source code on GitHub (`https://github.com/Workaddict/workaddict`), a "Made by Benedikt Lehner" credit whose name links to `https://github.com/BenediktLehner`, a link to report an issue, a link to the security policy, and links to the Clockify alternative page and the Clockify import guide in the current UI language. External links SHALL open in a new tab without sending a referrer. The links to the site's own pages SHALL be relative and open in the same tab.

#### Scenario: Footer links
- **WHEN** a visitor scrolls to the bottom of the start page
- **THEN** the footer shows "Made by Benedikt Lehner" with the name linking to the author's GitHub profile, and links to the source code, its issues, and its security policy, each opening in a new tab

#### Scenario: Search page links in footer
- **WHEN** a visitor with English selected clicks "Clockify alternative" in the footer
- **THEN** `clockify-alternative/` opens in the same tab

### Requirement: Start page quality
The start page SHALL be fully translated into English and German, SHALL render correctly in light and dark themes, SHALL NOT scroll horizontally at 360 px width, and SHALL load no images, fonts, scripts, or data from origins other than the app itself (the Content Security Policy stays unchanged).

#### Scenario: German start page
- **WHEN** a visitor with German selected opens the start page
- **THEN** intro, form, highlights, steps, and footer text are German, while the author name and project name stay unchanged

#### Scenario: No external requests before login
- **WHEN** a visitor opens the start page in the production build
- **THEN** the browser makes no network requests to other origins and logs no CSP violations

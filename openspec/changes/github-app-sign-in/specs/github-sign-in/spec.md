## Purpose

Lets people sign in to Workaddict with their GitHub account through the Workaddict GitHub App and pick their data repository from a list, instead of creating a personal access token and typing the repository name.

## ADDED Requirements

### Requirement: Sign in with GitHub
The sign-in page SHALL show "Sign in with GitHub" as its primary action. It SHALL redirect to GitHub's authorization page for the Workaddict GitHub App with a random `state` and a PKCE `code_challenge` (S256), kept only in this tab's `sessionStorage`. On return, the app SHALL remove `code` and `state` from the address, SHALL refuse a `state` that does not match, and SHALL exchange the code through the login helper.

#### Scenario: Successful authorization
- **WHEN** the user clicks "Sign in with GitHub" and authorizes the app on GitHub
- **THEN** the app returns to Workaddict, the address no longer contains `code` or `state`, and the repository picker opens

#### Scenario: State mismatch
- **WHEN** the app is opened with a `code` and a `state` that this tab did not create
- **THEN** the app does not contact the login helper and shows the sign-in page with the `loginFailed` fix

#### Scenario: User cancels on GitHub
- **WHEN** the user denies the authorization on GitHub
- **THEN** the app shows the sign-in page with a note that nothing was connected

### Requirement: Repository picker
After a GitHub sign-in, the app SHALL list the repositories the app token can reach (all installations of the app the user can access), sorted by owner and name, and SHALL let the user pick one. When exactly one repository is reachable, the app SHALL preselect it. The picker SHALL offer "Install the app on another account or repository", linking to the app's installation page. Picking a repository SHALL run the same access and push checks as a token sign-in.

#### Scenario: Several repositories
- **WHEN** the token reaches `acme/time-data` and `globex/hours`
- **THEN** the picker lists both, and choosing `globex/hours` opens its tracker

#### Scenario: No repository reachable
- **WHEN** the token reaches no repository
- **THEN** the picker explains that the Workaddict app is not installed for any repository the user can access, and offers the installation link and a copyable message for the repository owner

#### Scenario: Read-only repository
- **WHEN** the user picks a repository on which they have read but not write access
- **THEN** the app goes to the fix page with `noPushAccess`

### Requirement: App token in the vault
With "Stay signed in on this device" checked, the app SHALL store the app token in the vault as a token of kind `app` with the user's GitHub login, and SHALL save the picked repository as a workspace referencing it. Without it, the session SHALL be tab-only. The app SHALL NOT store the authorization code or the PKCE verifier after the exchange.

#### Scenario: Saved GitHub sign-in
- **WHEN** a user signs in with GitHub, keeps "Stay signed in on this device" and picks `acme/time-data`
- **THEN** the vault holds one `app` token and one workspace for `acme/time-data`, and `sessionStorage` no longer holds the verifier or state

### Requirement: Adding a workspace with the app token
When the vault holds an `app` token that is not rejected, "+ Add workspace" SHALL show the repositories reachable with it that are not yet workspaces, and SHALL add the chosen one without a new authorization. It SHALL also offer "Install the app on another account or repository" and "Use a token instead".

#### Scenario: Add a second repository
- **WHEN** a user signed in with GitHub on `acme/time-data` opens "+ Add workspace" and the token also reaches `globex/hours`
- **THEN** the page lists `globex/hours`, and choosing it opens `globex/hours` without leaving the app

### Requirement: Personal token as an alternative
The sign-in page, the join flow and "+ Add workspace" SHALL offer "Sign in with a token instead", which shows the repository and token fields with the existing token sign-in behavior. Workspaces saved with personal tokens SHALL keep working unchanged.

#### Scenario: Token sign-in still works
- **WHEN** the user clicks "Sign in with a token instead" and signs in with a valid fine-grained token
- **THEN** the workspace opens exactly as before this change

### Requirement: Login helper unavailable
When the login helper cannot be reached or answers with an error, the app SHALL show the `loginFailed` fix, which offers "Try again" and "Sign in with a token instead". Workspaces that are already signed in SHALL keep working, because they do not use the login helper.

#### Scenario: Helper down
- **WHEN** the login helper does not answer during a GitHub sign-in
- **THEN** the fix page shows `loginFailed` with "Try again" and "Sign in with a token instead"

#### Scenario: Signed-in user while helper is down
- **WHEN** the login helper is down and a user with a saved `app` workspace opens the app
- **THEN** the workspace opens and works normally

### Requirement: App token revoked
When GitHub rejects a stored `app` token, the app SHALL mark it "Token rejected" like any other token, and the fix page SHALL offer "Sign in with GitHub again", which replaces the token for every workspace using it after a new authorization.

#### Scenario: Authorization revoked on GitHub
- **WHEN** the user revoked the Workaddict app in their GitHub settings and opens the app
- **THEN** the workspaces using the app token are marked "Token rejected", and signing in with GitHub again clears the mark for all of them

### Requirement: Owner notice for token workspaces
When the build has the Workaddict GitHub App, the tracker SHALL show the owner of a workspace that is signed in with a personal token a notice that the team can sign in with GitHub once the Workaddict app is installed for the data repository, with a button to the app's installation page for the repository owner. The notice SHALL NOT be shown to members who are not owners or to GitHub sign-ins, and SHALL stay hidden for that repository on this device once dismissed.

#### Scenario: Owner with a personal token
- **WHEN** the owner of `acme/time-data` opens the tracker signed in with a fine-grained token
- **THEN** the tracker shows the notice with an "Install the app" button to the Workaddict app's installation page

#### Scenario: Notice dismissed
- **WHEN** the owner hides the notice
- **THEN** it is not shown again for `acme/time-data` on this device

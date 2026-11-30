## MODIFIED Requirements

### Requirement: Steps per sign-in error
The fix page SHALL show for each error only the steps the member can take themselves, each as one line of text with at most one button:
- `badRepoFormat`, `ownerNotFound`: copy `owner/name` from the address bar of the repository on GitHub.
- `invalidToken`: the token was copied incompletely or has expired, with the fine-grained token checklist and a button to the prefilled token form. For an `app` token: sign in with GitHub again.
- `orgRepoNotAccessible`, `repoNotFound`: accept the organization invitation, open the repository (a 404 page means an owner has to give access), and check the token's resource owner and repository selection (with a token created before access was granted as a sub-point).
- `ownRepoNotAccessible`: check the repository name and the token's repository selection.
- `personalRepoNotAccessible`: with a fine-grained token, the two alternatives (move the repository into an organization, or use a classic token); with a classic token, accept the repository invitation.
- `noPushAccess`: create a token with Contents read and write; for an `app` token, ask an owner for Write access.
- `appNotInstalled`: an owner has to install the Workaddict app for the repository, with a copyable message for the owner that links to the owner action page; for the user's own account, a button to install the app.
- `loginFailed`: try again, or sign in with a token instead.
- `offline`: check the internet connection. `rateLimit`: try again after the given time. `unknown`: try again.

#### Scenario: Organization repository not accessible
- **WHEN** the fix page shows `orgRepoNotAccessible` for `acme/time-data`
- **THEN** it shows three numbered steps with buttons to `https://github.com/orgs/acme/invitation`, `https://github.com/acme/time-data` and the member's token list, and no step about token approval

#### Scenario: Rate limit
- **WHEN** the fix page shows `rateLimit` with a reset time
- **THEN** it shows the reset time in the user's time format and the "Try again" action

#### Scenario: App not installed for an organization repository
- **WHEN** the fix page shows `appNotInstalled` for `acme/time-data` and the user is not an owner of `acme`
- **THEN** it explains that an owner of `acme` has to install the Workaddict app for `time-data` and offers "Copy message for the owner" with a link to `#/approve?org=acme&repo=time-data&member=<login>&via=app`

#### Scenario: App not installed on the user's own account
- **WHEN** the fix page shows `appNotInstalled` for `alice/time-data` and the signed-in GitHub login is `alice`
- **THEN** it offers a button to install the Workaddict app for `alice/time-data`

#### Scenario: Login failed
- **WHEN** the fix page shows `loginFailed`
- **THEN** it offers "Try again" and "Sign in with a token instead"

### Requirement: Owner action page
The app SHALL provide `#/approve?org=<owner>&repo=<name>&member=<login>[&kind=user][&via=app]` in both the logged-in and the logged-out app. It SHALL greet the owner with the member and repository and show one large button per action, in this order. With `via=app`: install or configure the Workaddict app for the repository, check that the member is in People (organization) or a collaborator (`kind=user`), and check Write access. Without `via=app`, for an organization owner: approve the member's token under Pending requests, check that the member is in People, and check Write access; for a personal-account owner (`kind=user`): add the member as a collaborator with Write access. Without `via=app`, directly under the approve button it SHALL explain that an empty Pending requests list means the token was created for the wrong resource owner or approval is off, offer a copyable note for the member, and below the actions recommend turning token approval off with a link to the organization's token policy. When `member` is missing, the page SHALL use neutral wording. When `org` or `repo` fails validation, the page SHALL show only a notice that the link is broken.

#### Scenario: Logged-in owner opens the link
- **WHEN** a signed-in owner opens `#/approve?org=acme&repo=time-data&member=alice`
- **THEN** the owner page is shown inside the app instead of redirecting to the tracker, with a button to `https://github.com/organizations/acme/settings/personal-access-token-requests`

#### Scenario: Empty pending list
- **WHEN** the owner reads the hint under the approve button
- **THEN** it says that alice's token is not listed if it was created for alice's own account, and a "Copy note for alice" button copies a message asking them to create a new token with `acme` as the resource owner

#### Scenario: Broken owner link
- **WHEN** someone opens `#/approve?org=<script>&repo=x`
- **THEN** the page shows only a broken-link notice and no GitHub buttons

#### Scenario: Owner installs the app
- **WHEN** an owner opens `#/approve?org=acme&repo=time-data&member=alice&via=app`
- **THEN** the first button opens the Workaddict app's installation page for `acme`, and no token approval button or approval policy hint is shown

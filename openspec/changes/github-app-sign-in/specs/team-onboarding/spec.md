## MODIFIED Requirements

### Requirement: Setup path for one person or a team
The setup wizard SHALL first ask who the setup is for and SHALL remember the answer with the rest of the progress. The choice SHALL be presented as a selector with three options: "Just me", "A team with an organization" and "A team on my account". The selector SHALL stay visible at the top of the wizard after a choice is made. Choosing an option SHALL mark it as selected and open the rest of the wizard below it, and the user SHALL be able to switch to another option at any time from the same selector. Before a choice is made, nothing below the selector SHALL be shown except a short hint on which option to pick. A person who only tracks their own time SHALL NOT be asked to create an organization.

When either team option is selected, the wizard SHALL show a comparison of the two team paths that states at least these points: with an organization, the owner creates a free organization, sets its base permission and installs the Workaddict app once, and members only accept the invitation and sign in with GitHub; on the owner's account, no organization is needed, the owner adds each member as a collaborator and installs the Workaddict app on their account for the data repository; on both paths nobody needs to create a token; in both paths the user's code repositories stay where they are. The organization path SHALL be marked as recommended.

For the solo path the wizard SHALL ask for the user's GitHub username instead of an organization name and SHALL show only these steps: create the new, empty data repository; install the Workaddict app for that repository; check setup and sign in. It SHALL NOT show the organization, base permission, invite or invite-link steps. It SHALL state that "A team on my account" or moving the repository to an organization are the ways to work with others later.

For the "A team on my account" path the wizard SHALL ask for the owner's GitHub username and SHALL show these steps in order: create the new, empty data repository in the owner's account; add members as collaborators on the repository (link to `https://github.com/<user>/<repo>/settings/access`); install the Workaddict app for the repository; invite the team; check setup and sign in.

#### Scenario: Solo setup skips the organization steps
- **WHEN** the user chooses "Just me" and enters the username `my-name`
- **THEN** the wizard shows two steps plus sign-in (repository and app installation), links to `https://github.com/new?owner=my-name&name=time-data&visibility=private`, and shows no organization, base permission, token or invite step

#### Scenario: Team on a personal account
- **WHEN** the user chooses "A team on my account" and enters the username `ben`
- **THEN** the wizard shows the steps repository, collaborators, app installation and invite plus sign-in, the collaborators step links to `https://github.com/ben/time-data/settings/access`, and no organization, base permission or token step is shown

#### Scenario: Comparison of team paths
- **WHEN** the user selects either team option
- **THEN** the wizard shows the comparison, marks the organization path as recommended and states that nobody needs to create a token on either path

#### Scenario: Choice stays visible
- **WHEN** the user chooses "A team with an organization"
- **THEN** all three options remain visible, that option is shown as selected, and the organization field and team steps appear below the selector

#### Scenario: Switching the path
- **WHEN** the user has chosen one path and then selects another option in the selector
- **THEN** the wizard shows that path's field and steps, keeping the entered name

#### Scenario: Nothing chosen yet
- **WHEN** the wizard opens without saved progress
- **THEN** no option is selected and no name field or step is shown

#### Scenario: Keyboard selection
- **WHEN** a keyboard user focuses the selector and presses an arrow key
- **THEN** the next option becomes selected, as in a radio group

#### Scenario: Progress saved before the choice existed
- **WHEN** saved progress holds a name but no chosen path
- **THEN** the wizard treats it as a team setup with an organization and keeps the progress

### Requirement: Personalized setup steps
The setup wizard SHALL say near the top, before any name is asked, that Workaddict does not use or change the user's code project and stores the time data in its own new, empty repository. For a team with an organization, it SHALL also say that the organization holds only that repository and that the user's code stays where it is.

The wizard SHALL ask for the account name once (organization for a team with an organization, username otherwise). The repository name SHALL default to `time-data` and SHALL be shown as a line "Data repository: <owner>/<repo>, new and empty" with a "Change name" action that reveals the repository name field. The field SHALL be shown expanded when the saved name differs from the default.

For a team with an organization the wizard SHALL show these steps in order: create a free organization; create a new, empty private data repository from a link that prefills owner, name and private visibility; set the organization's base repository permission to Write; install the Workaddict app on the organization for the data repository only; invite members; invite the team; check setup and sign in. Each step SHALL have a link to the matching GitHub page personalized with the account and repository names, a short explanation and a fallback menu path. The app installation step SHALL tell the user to choose "Only select repositories" and the data repository.

Until the account name is a valid GitHub login and the repository name is valid, the wizard SHALL stay on the name page: its "Next" action SHALL be disabled and no step page SHALL open, also not from a page named in the address. Steps already done SHALL stay done while the names are invalid.

#### Scenario: Code project untouched
- **WHEN** the user opens the wizard and chooses any path
- **THEN** the page states that Workaddict creates its own new, empty repository and does not use the user's code project

#### Scenario: Repository name hidden by default
- **WHEN** the user enters the organization `my-team` without changing the repository name
- **THEN** the wizard shows "Data repository: my-team/time-data, new and empty" with a "Change name" action and no repository name input

#### Scenario: Change repository name
- **WHEN** the user clicks "Change name"
- **THEN** the repository name input appears prefilled with `time-data`

#### Scenario: Links use the entered names
- **WHEN** the owner enters the organization `my-team` and keeps the repository name `time-data`
- **THEN** the repository step links to `https://github.com/new` with owner `my-team`, name `time-data` and private visibility, and the organization settings links contain `my-team`

#### Scenario: Steps locked before a name
- **WHEN** the owner has chosen a team path and the name field is empty
- **THEN** the wizard stays on the name page with "Next" disabled and shows no step's GitHub link

#### Scenario: Invalid organization name
- **WHEN** the owner enters an organization name that does not match GitHub's login pattern
- **THEN** the wizard shows a validation message at the field, keeps "Next" disabled, and does not build links from the name

#### Scenario: Invalid repository name
- **WHEN** the owner enters a valid organization name but an invalid repository name
- **THEN** "Next" stays disabled

#### Scenario: Step in the address before a valid name
- **WHEN** the owner opens `#/setup?step=install` while no valid name is saved
- **THEN** the wizard shows the name page

#### Scenario: Base permission explained
- **WHEN** the owner views the base permission step
- **THEN** the wizard explains that Write applies to all repositories of the organization and recommends an organization used only for the time data

#### Scenario: App installation step
- **WHEN** the owner of `my-team` views the app installation step
- **THEN** it links to the Workaddict app's installation page for `my-team` and tells them to choose "Only select repositories" with `time-data`

### Requirement: Join flow
Opening `#/join?repo=<owner>/<name>` SHALL show a join flow for that repository with these steps in order: accept the invitation, confirm access to the repository in the browser, sign in with GitHub. This SHALL apply while logged out and while signed in; signed in, the flow SHALL be shown without app chrome, its back link SHALL return to "+ Add workspace", and its sign-in step SHALL add a workspace as described for the setup wizard entry, reusing a stored `app` token when it reaches the repository. The sign-in step SHALL stay locked until the member confirms they can open the repository. After the GitHub sign-in, the repository from the link SHALL be preselected in the picker. With `&kind=user`, the invitation step SHALL link to the repository invitation `https://github.com/<owner>/<name>/invitations`. The sign-in step SHALL also offer "Sign in with a token instead".

#### Scenario: Valid join link
- **WHEN** a logged-out member opens `#/join?repo=my-team/time-data`
- **THEN** the join flow shows the repository `my-team/time-data` and a link to `https://github.com/orgs/my-team/invitation`

#### Scenario: Join link for a personal account
- **WHEN** a logged-out member opens `#/join?repo=ben/time-data&kind=user`
- **THEN** the invitation step links to `https://github.com/ben/time-data/invitations` and, once access is confirmed, the sign-in step offers "Sign in with GitHub" and shows no classic token warning

#### Scenario: Invalid join link
- **WHEN** a logged-out member opens `#/join?repo=not a repo`
- **THEN** the start page opens with a notice that the invite link is invalid

#### Scenario: Invalid join link while signed in
- **WHEN** a signed-in user opens `#/join?repo=not a repo`
- **THEN** "+ Add workspace" opens with a notice that the invite link is invalid

#### Scenario: Member cannot open the repository
- **WHEN** the member answers that the repository shows a 404 page
- **THEN** the sign-in step stays locked, the flow explains that access is missing, and it offers a copyable message for the owner

#### Scenario: Member can open the repository
- **WHEN** the member confirms they can see the repository of an organization
- **THEN** the sign-in step unlocks with "Sign in with GitHub", and after authorization `my-team/time-data` is preselected

#### Scenario: Logged-in user opens join link
- **WHEN** a signed-in user with workspace `acme/time-data` opens `#/join?repo=globex/hours`
- **THEN** the join flow for `globex/hours` opens, and after a successful sign-in step `globex/hours` is saved as a workspace and the tab switches to it while `acme/time-data` stays saved

### Requirement: Setup check at sign-in
The last setup step SHALL be titled "Check setup and sign in". When sign-in from the setup wizard fails, the fix page SHALL name the setup step that most likely needs to be redone and SHALL link back to the wizard with that step opened.

#### Scenario: Repository missing
- **WHEN** sign-in from the setup wizard fails because `my-team/time-data` is not found
- **THEN** the fix page links back to the setup wizard with the repository step opened

#### Scenario: Token for wrong owner
- **WHEN** sign-in from the setup wizard fails with `appNotInstalled` because the Workaddict app is not installed for `my-team/time-data`
- **THEN** the fix page links back to the setup wizard with the app installation step opened

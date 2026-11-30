## MODIFIED Requirements

### Requirement: Workspaces and tokens
A workspace SHALL consist of a data repository (`owner/name`), its branch, a name the user can change in Settings (default `owner/name`, kept encrypted in the vault), and a reference to a stored token. A token SHALL be stored once and MAY be referenced by several workspaces. For each token the system SHALL store the GitHub login it belongs to, and its kind (classic, fine-grained, or `app` for a Workaddict GitHub App user token). An `app` token MAY serve repositories of several owners. A repository SHALL appear in at most one workspace.

#### Scenario: Renaming a workspace
- **WHEN** the user renames `globex/hours` to "Globex client" in Settings
- **THEN** the switcher and the top bar show "Globex client", and an empty name shows `globex/hours` again

#### Scenario: Two repositories with one token
- **WHEN** the user adds `acme/time-data` and `acme/other-data` with the same fine-grained token
- **THEN** the vault holds one token and two workspaces referencing it

#### Scenario: Adding an existing repository
- **WHEN** the user adds `acme/time-data` and a workspace for it already exists
- **THEN** the system switches to the existing workspace and offers to replace its token instead of creating a duplicate

#### Scenario: One app token for several owners
- **WHEN** a user signed in with GitHub adds `acme/time-data` and `globex/hours` from the repository picker
- **THEN** the vault holds one `app` token and two workspaces referencing it

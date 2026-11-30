## Purpose

A minimal, open-source service that exchanges a GitHub authorization code for a user access token on behalf of the static Workaddict app, because GitHub's token endpoint requires the client secret and allows no cross-origin requests.

## ADDED Requirements

### Requirement: Code exchange endpoint
The login helper SHALL offer exactly one endpoint, `POST /token`, accepting JSON `{ code, code_verifier, redirect_uri }`. It SHALL forward these with the app's client ID and client secret to `https://github.com/login/oauth/access_token` and SHALL return only `{ access_token, token_type, scope }` from GitHub's answer, or `{ error }`. Every other path and method SHALL answer 404 or 405.

#### Scenario: Valid code
- **WHEN** the app posts a valid code and verifier to `/token`
- **THEN** the helper answers 200 with the access token

#### Scenario: Invalid code
- **WHEN** GitHub rejects the code
- **THEN** the helper answers 400 with `{ "error": "bad_verification_code" }` and no other GitHub fields

#### Scenario: Other path
- **WHEN** someone sends `GET /`
- **THEN** the helper answers 404

### Requirement: Allowed origins
The login helper SHALL answer CORS requests only for the configured app origins (`https://workaddict.me` and, for development, `http://localhost:5173`). It SHALL refuse requests from other origins without contacting GitHub, and SHALL accept only a `redirect_uri` that belongs to an allowed origin.

#### Scenario: Foreign origin
- **WHEN** a page on `https://evil.example` posts to `/token`
- **THEN** the helper answers 403 and does not call GitHub

### Requirement: No storage or logging of secrets
The login helper SHALL NOT store anything and SHALL NOT log request bodies, codes, verifiers, tokens or GitHub's answers. It MAY log the time, the status code and the origin of each request. The client secret SHALL exist only as an encrypted Worker secret, never in the repository.

#### Scenario: Logs after a sign-in
- **WHEN** a user signs in and the operator reads the helper's logs
- **THEN** the logs show the request time, origin and status, and no code, verifier or token

### Requirement: Open source and reproducible deployment
The login helper's source SHALL live in this repository under `login-helper/` with tests. A GitHub Actions workflow SHALL deploy it to Cloudflare Workers at `https://workaddict-login.b-lehner1.workers.dev` from the default branch only. `login-helper/README.md` SHALL document the GitHub App settings it relies on and how to rotate the client secret.

#### Scenario: Deploy after a change
- **WHEN** a change under `login-helper/` is merged to the default branch
- **THEN** the workflow runs the helper's tests and deploys it only when they pass

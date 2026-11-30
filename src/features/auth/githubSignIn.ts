import { githubApp } from '../../config/github'
import type { SignInFrom } from './signInAttempt'

/**
 * "Sign in with GitHub" through the Workaddict GitHub App (design D2): the OAuth web flow with
 * PKCE (S256) and `state`, finished by the login helper, which holds the client secret.
 *
 * 1. `startGitHubSignIn` keeps `state`, the PKCE verifier and where the sign-in started in this
 *    tab's `sessionStorage`, and goes to GitHub.
 * 2. GitHub returns to `<origin>/?code=…&state=…`. `takeGitHubCallback` (in `main.tsx`, before the
 *    router) removes the query from the address and opens `#/github`.
 * 3. `completeGitHubSignIn` checks `state`, exchanges the code through the helper and clears the
 *    stored values, whatever the outcome.
 */

const KEY = 'workaddict.oauth'
/** The route that finishes a GitHub sign-in (`GitHubSignInPage`). */
export const CALLBACK_ROUTE = '/github'

export interface GitHubSignInContext {
  from: SignInFrom
  /** `owner/name` to preselect in the repository picker (join flow, invite links). */
  repoHint?: string
  /** The profile whose token is replaced (`from: 'profile'`). */
  profileId?: string
}

interface Pending extends GitHubSignInContext {
  state: string
  verifier: string
}

export interface CallbackParams {
  code?: string
  state?: string
  error?: string
  /** `install` or `update` when GitHub returns from installing the app (design D4). */
  setupAction?: string
}

export type GitHubSignInResult =
  | { kind: 'token'; token: string; context: GitHubSignInContext }
  /** The user cancelled on GitHub. */
  | { kind: 'denied'; context?: GitHubSignInContext }
  /** State mismatch, an unusable answer, or the login helper failed. */
  | { kind: 'failed'; context?: GitHubSignInContext }
  /** Returned from installing the app: a fresh sign-in was started instead (design D4). */
  | { kind: 'restarted' }

// ---- PKCE ------------------------------------------------------------------------------------

function base64url(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** 32 random bytes, base64url: 43 characters, within PKCE's 43–128. */
export function randomToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

/** The S256 code challenge for a verifier (RFC 7636). */
export async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(digest))
}

// ---- stored state ------------------------------------------------------------------------------

function readPending(): Pending | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as Partial<Pending>
    if (typeof p.state !== 'string' || typeof p.verifier !== 'string') return null
    return p as Pending
  } catch {
    return null
  }
}

function clearPending() {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // storage unavailable
  }
}

const contextOf = (p: Pending): GitHubSignInContext => ({
  from: p.from,
  ...(p.repoHint ? { repoHint: p.repoHint } : {}),
  ...(p.profileId ? { profileId: p.profileId } : {}),
})

/** The page GitHub returns to: this app's address without query or hash. */
export function redirectUri(href = window.location.href): string {
  const url = new URL(href)
  return `${url.origin}${url.pathname}`
}

// ---- the flow --------------------------------------------------------------------------------

/** Builds the authorization URL and remembers what is needed to finish the sign-in. */
export async function prepareGitHubSignIn(
  context: GitHubSignInContext,
  href = window.location.href,
): Promise<string> {
  const pending: Pending = { ...context, state: randomToken(), verifier: randomToken() }
  sessionStorage.setItem(KEY, JSON.stringify(pending))
  const params = new URLSearchParams({
    client_id: githubApp.clientId,
    redirect_uri: redirectUri(href),
    state: pending.state,
    code_challenge: await codeChallenge(pending.verifier),
    code_challenge_method: 'S256',
  })
  return `https://github.com/login/oauth/authorize?${params}`
}

/** Leaves the app for GitHub's authorization page. */
export async function startGitHubSignIn(
  context: GitHubSignInContext,
  go: (url: string) => void = (url) => window.location.assign(url),
): Promise<void> {
  go(await prepareGitHubSignIn(context))
}

let callback: CallbackParams | null = null

/**
 * Called once in `main.tsx` before the router mounts: takes `code`, `state`, `error` and
 * `setup_action` out of the address (so they never stay in the history or reach a bookmark) and
 * opens the route that finishes the sign-in. Returns whether the address held a callback.
 */
export function takeGitHubCallback(loc: Location = window.location): boolean {
  const params = new URLSearchParams(loc.search)
  const found: CallbackParams = {}
  for (const [key, name] of [
    ['code', 'code'],
    ['state', 'state'],
    ['error', 'error'],
    ['setup_action', 'setupAction'],
  ] as const) {
    const value = params.get(key)
    if (value) found[name] = value
  }
  if (!found.code && !found.error) return false
  callback = found
  window.history.replaceState(null, '', `${loc.pathname}#${CALLBACK_ROUTE}`)
  return true
}

/** The callback taken from the address, once; later calls get null. */
export function consumeGitHubCallback(): CallbackParams | null {
  const c = callback
  callback = null
  return c
}

/** Thrown when the login helper cannot be reached or refuses the code. */
export class LoginHelperError extends Error {}

/** Trades the code for a token through the login helper (design D2 step 3). */
export async function exchangeCode(
  code: string,
  verifier: string,
  redirect: string,
  fetchFn: typeof fetch = (...args) => fetch(...args),
): Promise<string> {
  let res: Response
  try {
    res = await fetchFn(`${githubApp.loginHelperUrl}/token`, {
      method: 'POST',
      credentials: 'omit',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, code_verifier: verifier, redirect_uri: redirect }),
    })
  } catch {
    throw new LoginHelperError('unreachable')
  }
  let body: { access_token?: unknown; error?: unknown }
  try {
    body = (await res.json()) as typeof body
  } catch {
    throw new LoginHelperError(`status ${res.status}`)
  }
  if (!res.ok || typeof body.access_token !== 'string' || !body.access_token) {
    const reason = typeof body.error === 'string' ? body.error : `status ${res.status}`
    // Only the error code (e.g. `bad_verification_code`), never the code or a token.
    if (import.meta.env.DEV) console.warn(`[github-sign-in] login helper: ${reason}`)
    throw new LoginHelperError(reason)
  }
  return body.access_token
}

/**
 * Finishes a GitHub sign-in from the callback. The stored state and verifier are removed in every
 * case, and the login helper is contacted only when `state` matches this tab's.
 */
export async function completeGitHubSignIn(
  params: CallbackParams,
  deps: { fetchFn?: typeof fetch; go?: (url: string) => void; href?: string } = {},
): Promise<GitHubSignInResult> {
  const pending = readPending()
  clearPending()
  const context = pending ? contextOf(pending) : undefined

  if (params.error) {
    return params.error === 'access_denied'
      ? { kind: 'denied', context }
      : { kind: 'failed', context }
  }
  const matches = !!pending && !!params.state && params.state === pending.state
  if (!matches) {
    // Back from installing the app: that code has neither our challenge nor our state, so it is
    // never used. A normal sign-in returns at once, because the user has just authorized.
    if (params.setupAction && params.code) {
      const go = deps.go ?? ((url: string) => window.location.assign(url))
      go(await prepareGitHubSignIn(context ?? { from: 'start' }, deps.href))
      return { kind: 'restarted' }
    }
    return { kind: 'failed', context }
  }
  if (!params.code) return { kind: 'failed', context }
  try {
    const token = await exchangeCode(
      params.code,
      pending.verifier,
      redirectUri(deps.href),
      deps.fetchFn,
    )
    return { kind: 'token', token, context: contextOf(pending) }
  } catch {
    return { kind: 'failed', context }
  }
}

// ---- the result, for the page that finishes the sign-in --------------------------------------

let finishing: Promise<GitHubSignInResult> | null = null
let held: { token: string; context: GitHubSignInContext } | null = null

/**
 * Starts finishing the callback taken from the address (once, also under React's double effects)
 * and returns the same promise to every caller; null when there is no callback.
 */
export function finishGitHubSignIn(): Promise<GitHubSignInResult> | null {
  const params = consumeGitHubCallback()
  if (params) {
    finishing = completeGitHubSignIn(params).then((result) => {
      if (result.kind === 'token') held = { token: result.token, context: result.context }
      // Only a token is worth coming back to; anything else is handled once.
      else finishing = null
      return result
    })
  }
  return finishing
}

/**
 * The token of the last GitHub sign-in in this tab, kept in memory only (like `signInAttempt`),
 * so the repository picker can be shown again after a failed pick.
 */
export function heldGitHubSignIn() {
  return held
}

export function resetGitHubSignInForTests() {
  finishing = null
  held = null
  callback = null
}

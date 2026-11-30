/**
 * Defaults for "Sign in with GitHub" (design D8). Plain values without `import.meta.env`, so
 * `vite.config.ts` (Node) can use them for the Content Security Policy.
 */

/** Public client ID of the Workaddict GitHub App; public by design. */
export const DEFAULT_GITHUB_APP_CLIENT_ID = 'Iv23liVgl12XQlQAsKGW'
/** https://github.com/apps/workaddict */
export const DEFAULT_GITHUB_APP_SLUG = 'workaddict'
/** The code-for-token exchange service (`login-helper/`). */
export const DEFAULT_LOGIN_HELPER_URL = 'https://workaddict-login.b-lehner1.workers.dev'

export interface GitHubAppConfig {
  /** Empty: no GitHub App, the token form is the only sign-in (self-hosting, design D9). */
  clientId: string
  slug: string
  loginHelperUrl: string
}

/**
 * The configuration from build-time variables. An unset variable keeps the default; an empty
 * `VITE_GITHUB_APP_CLIENT_ID` turns "Sign in with GitHub" off.
 */
export function githubAppConfig(env: Record<string, string | undefined>): GitHubAppConfig {
  return {
    clientId: (env.VITE_GITHUB_APP_CLIENT_ID ?? DEFAULT_GITHUB_APP_CLIENT_ID).trim(),
    slug: (env.VITE_GITHUB_APP_SLUG || DEFAULT_GITHUB_APP_SLUG).trim(),
    loginHelperUrl: (env.VITE_LOGIN_HELPER_URL || DEFAULT_LOGIN_HELPER_URL)
      .trim()
      .replace(/\/+$/, ''),
  }
}

/** The origin the CSP must allow for the login helper, or null when the app is turned off. */
export function loginHelperOrigin(config: GitHubAppConfig): string | null {
  if (!config.clientId) return null
  try {
    return new URL(config.loginHelperUrl).origin
  } catch {
    return null
  }
}

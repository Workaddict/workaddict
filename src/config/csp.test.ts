import { buildCsp } from './csp'
import { githubAppConfig, loginHelperOrigin } from './githubApp'

const BEFORE =
  "default-src 'self'; script-src 'self'; style-src 'self'; " +
  "img-src 'self' data: blob: https://avatars.githubusercontent.com; font-src 'self' data:; " +
  'connect-src https://api.github.com https://*.clockify.me; ' +
  "object-src 'none'; base-uri 'self'; form-action 'none'; " +
  "require-trusted-types-for 'script'; trusted-types 'none'"

describe('Content Security Policy', () => {
  it('adds only the login helper origin to connect-src', () => {
    const csp = buildCsp(loginHelperOrigin(githubAppConfig({})))
    expect(csp).toBe(
      BEFORE.replace(
        'connect-src https://api.github.com',
        'connect-src https://api.github.com https://workaddict-login.b-lehner1.workers.dev',
      ),
    )
  })

  it('uses the configured helper origin, without its path', () => {
    const csp = buildCsp(
      loginHelperOrigin(githubAppConfig({ VITE_LOGIN_HELPER_URL: 'http://localhost:8787/x/' })),
    )
    expect(csp).toContain('connect-src https://api.github.com http://localhost:8787 https://')
  })

  it('stays as before in a build without a GitHub App', () => {
    expect(buildCsp(loginHelperOrigin(githubAppConfig({ VITE_GITHUB_APP_CLIENT_ID: '' })))).toBe(
      BEFORE,
    )
  })
})

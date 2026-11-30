// Strict CSP for the production build only (the dev server relies on inline scripts).
// Scripts only from our own origin, network only to the GitHub API, the login helper of
// "Sign in with GitHub" (when this build has a GitHub App) and Clockify (one-time import).
// Trusted Types: no string may reach an HTML/script sink, and no policy may be created.
// `frame-ancestors` is absent because browsers ignore it in a <meta> CSP and GitHub Pages cannot
// send headers; framing is refused in the app instead (src/app/FrameGuard.tsx).
export function buildCsp(helperOrigin: string | null): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data: blob: https://avatars.githubusercontent.com",
    "font-src 'self' data:",
    ['connect-src https://api.github.com', helperOrigin, 'https://*.clockify.me']
      .filter(Boolean)
      .join(' '),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    "require-trusted-types-for 'script'",
    "trusted-types 'none'",
  ].join('; ')
}

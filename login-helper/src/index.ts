// Workaddict login helper: exchanges a GitHub authorization code for a user access token.
// GitHub's token endpoint requires the client secret and sends no CORS headers, so the static
// app cannot do this step itself. This Worker stores nothing and logs only status and origin.

export interface Env {
  /** Public client ID of the Workaddict GitHub App. */
  CLIENT_ID: string
  /** Client secret, set with `wrangler secret put CLIENT_SECRET`; never in the repository. */
  CLIENT_SECRET: string
  /** Comma-separated app origins, e.g. `https://workaddict.me,http://localhost:5173`. */
  ALLOWED_ORIGINS: string
}

const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token'
const MAX_BODY = 4096

function allowedOrigins(env: Env): string[] {
  return env.ALLOWED_ORIGINS.split(',')
    .map((o) => o.trim())
    .filter(Boolean)
}

function corsHeaders(origin: string): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

function json(body: unknown, status: number, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
  })
}

function isText(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= max
}

async function exchange(request: Request, env: Env, origin: string): Promise<Response> {
  const cors = corsHeaders(origin)
  const raw = await request.text()
  if (raw.length > MAX_BODY) return json({ error: 'invalid_request' }, 400, cors)
  let input: Record<string, unknown>
  try {
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) throw new Error('not an object')
    input = parsed as Record<string, unknown>
  } catch {
    return json({ error: 'invalid_request' }, 400, cors)
  }
  const { code, code_verifier, redirect_uri } = input
  if (!isText(code, 256) || !isText(code_verifier, 128) || !isText(redirect_uri, 512)) {
    return json({ error: 'invalid_request' }, 400, cors)
  }
  // The redirect URI must belong to the calling app, so a code can only be redeemed by the
  // origin GitHub sent it to.
  let redirectOrigin: string
  try {
    redirectOrigin = new URL(redirect_uri).origin
  } catch {
    return json({ error: 'invalid_request' }, 400, cors)
  }
  if (redirectOrigin !== origin) return json({ error: 'invalid_request' }, 400, cors)

  let answer: Record<string, unknown>
  try {
    const res = await fetch(GITHUB_TOKEN_URL, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: env.CLIENT_ID,
        // Trimmed: `wrangler secret put` from a pipe can keep a trailing newline.
        client_secret: env.CLIENT_SECRET.trim(),
        code,
        code_verifier,
        redirect_uri,
      }),
    })
    if (!res.ok) return json({ error: 'github_unavailable' }, 502, cors)
    answer = (await res.json()) as Record<string, unknown>
  } catch {
    return json({ error: 'github_unavailable' }, 502, cors)
  }

  if (typeof answer.error === 'string') {
    // Only GitHub's error code, never its description or any other field.
    const error = /^[a-z_]{1,64}$/.test(answer.error) ? answer.error : 'unknown_error'
    return json({ error }, 400, cors)
  }
  if (typeof answer.access_token !== 'string') {
    return json({ error: 'github_unavailable' }, 502, cors)
  }
  return json(
    {
      access_token: answer.access_token,
      token_type: typeof answer.token_type === 'string' ? answer.token_type : 'bearer',
      scope: typeof answer.scope === 'string' ? answer.scope : '',
    },
    200,
    cors,
  )
}

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url)
  if (url.pathname !== '/token') return json({ error: 'not_found' }, 404)
  const origin = request.headers.get('Origin')
  const allowed = origin !== null && allowedOrigins(env).includes(origin)
  if (request.method === 'OPTIONS') {
    return allowed && origin
      ? new Response(null, { status: 204, headers: corsHeaders(origin) })
      : json({ error: 'forbidden' }, 403)
  }
  if (request.method !== 'POST') {
    return json({ error: 'method_not_allowed' }, 405, { Allow: 'POST, OPTIONS' })
  }
  if (!allowed || !origin) return json({ error: 'forbidden' }, 403)
  return exchange(request, env, origin)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const response = await handle(request, env)
    // The only log line: never the body, code, verifier, token or GitHub's answer.
    console.log(
      JSON.stringify({
        status: response.status,
        origin: (request.headers.get('Origin') ?? '-').slice(0, 200),
      }),
    )
    return response
  },
}

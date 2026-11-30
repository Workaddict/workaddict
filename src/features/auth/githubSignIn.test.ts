import { githubApp } from '../../config/github'
import {
  codeChallenge,
  completeGitHubSignIn,
  consumeGitHubCallback,
  exchangeCode,
  LoginHelperError,
  prepareGitHubSignIn,
  takeGitHubCallback,
  type GitHubSignInContext,
} from './githubSignIn'

const HREF = 'https://workaddict.me/#/login'

function helper(answer: unknown, status = 200) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(answer), { status }))
}

async function begin(context: GitHubSignInContext = { from: 'start' }) {
  const url = new URL(await prepareGitHubSignIn(context, HREF))
  return { url, state: url.searchParams.get('state')! }
}

beforeEach(() => {
  sessionStorage.clear()
  githubApp.clientId = 'Iv23-test'
  githubApp.loginHelperUrl = 'https://workaddict-login.b-lehner1.workers.dev'
})

describe('GitHub sign-in', () => {
  it('computes the RFC 7636 S256 challenge', async () => {
    // Example from RFC 7636, appendix B.
    expect(await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    )
  })

  it('sends the user to GitHub with state and a PKCE challenge', async () => {
    const { url, state } = await begin({ from: 'join', repoHint: 'acme/time-data' })
    expect(`${url.origin}${url.pathname}`).toBe('https://github.com/login/oauth/authorize')
    expect(url.searchParams.get('client_id')).toBe('Iv23-test')
    expect(url.searchParams.get('redirect_uri')).toBe('https://workaddict.me/')
    expect(url.searchParams.get('code_challenge_method')).toBe('S256')
    expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/)
    // Only this tab knows the verifier; the URL carries just the challenge.
    const stored = JSON.parse(sessionStorage.getItem('workaddict.oauth')!) as {
      verifier: string
      repoHint: string
    }
    expect(url.searchParams.get('code_challenge')).toBe(await codeChallenge(stored.verifier))
    expect(url.toString()).not.toContain(stored.verifier)
    expect(stored.repoHint).toBe('acme/time-data')
  })

  it('exchanges the code through the helper and cleans up', async () => {
    const { state } = await begin({ from: 'join', repoHint: 'acme/time-data' })
    const { verifier } = JSON.parse(sessionStorage.getItem('workaddict.oauth')!) as {
      verifier: string
    }
    const fetchFn = helper({ access_token: 'ghu_abc', token_type: 'bearer', scope: '' })
    const result = await completeGitHubSignIn({ code: 'c0de', state }, { fetchFn, href: HREF })
    expect(result).toEqual({
      kind: 'token',
      token: 'ghu_abc',
      context: { from: 'join', repoHint: 'acme/time-data' },
    })
    const [url, init] = fetchFn.mock.calls[0]!
    expect(url).toBe('https://workaddict-login.b-lehner1.workers.dev/token')
    expect(JSON.parse(init!.body as string)).toEqual({
      code: 'c0de',
      code_verifier: verifier,
      redirect_uri: 'https://workaddict.me/',
    })
    expect(sessionStorage.getItem('workaddict.oauth')).toBeNull()
  })

  it('refuses a state this tab did not create, without contacting the helper', async () => {
    await begin()
    const fetchFn = helper({ access_token: 'ghu_abc' })
    const result = await completeGitHubSignIn({ code: 'c0de', state: 'forged' }, { fetchFn })
    expect(result.kind).toBe('failed')
    expect(fetchFn).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('workaddict.oauth')).toBeNull()
  })

  it('refuses a callback when this tab started no sign-in', async () => {
    const fetchFn = helper({ access_token: 'ghu_abc' })
    expect(await completeGitHubSignIn({ code: 'c0de', state: 'x' }, { fetchFn })).toEqual({
      kind: 'failed',
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('reports a denied authorization and cleans up', async () => {
    const { state } = await begin()
    const fetchFn = helper({})
    const result = await completeGitHubSignIn({ error: 'access_denied', state }, { fetchFn })
    expect(result).toEqual({ kind: 'denied', context: { from: 'start' } })
    expect(fetchFn).not.toHaveBeenCalled()
    expect(sessionStorage.getItem('workaddict.oauth')).toBeNull()
  })

  it('reports a helper error as failed', async () => {
    const { state } = await begin()
    const fetchFn = helper({ error: 'bad_verification_code' }, 400)
    expect((await completeGitHubSignIn({ code: 'c', state }, { fetchFn })).kind).toBe('failed')
    const down = vi.fn<typeof fetch>(async () => {
      throw new TypeError('network')
    })
    await expect(exchangeCode('c', 'v', 'https://workaddict.me/', down)).rejects.toBeInstanceOf(
      LoginHelperError,
    )
  })

  it('never uses the code from an app installation and starts a fresh sign-in', async () => {
    const fetchFn = helper({ access_token: 'ghu_abc' })
    const go = vi.fn()
    const result = await completeGitHubSignIn(
      { code: 'install-code', setupAction: 'install' },
      { fetchFn, go, href: HREF },
    )
    expect(result).toEqual({ kind: 'restarted' })
    expect(fetchFn).not.toHaveBeenCalled()
    const url = new URL(go.mock.calls[0]![0] as string)
    expect(url.pathname).toBe('/login/oauth/authorize')
    expect(url.searchParams.get('state')).toBe(
      (JSON.parse(sessionStorage.getItem('workaddict.oauth')!) as { state: string }).state,
    )
  })

  it('takes the callback out of the address before the router starts', () => {
    window.history.replaceState(null, '', '/?code=c0de&state=s1&setup_action=install#/login')
    expect(takeGitHubCallback()).toBe(true)
    expect(window.location.search).toBe('')
    expect(window.location.hash).toBe('#/github')
    expect(consumeGitHubCallback()).toEqual({ code: 'c0de', state: 's1', setupAction: 'install' })
    expect(consumeGitHubCallback()).toBeNull()

    window.history.replaceState(null, '', '/?utm=x#/')
    expect(takeGitHubCallback()).toBe(false)
    expect(window.location.search).toBe('?utm=x')
  })
})

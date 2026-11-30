import { isStorageError } from '../errors'
import { listAppRepositories, type ReachableRepo } from './installations'

function repo(owner: string, name: string): ReachableRepo {
  return {
    full_name: `${owner}/${name}`,
    owner: { login: owner, type: owner === 'alice' ? 'User' : 'Organization' },
    default_branch: 'main',
    private: true,
    permissions: { push: true, pull: true },
  }
}

/** Two installations: `acme` with 120 repositories (two pages) and `globex` with one. */
function mockGitHub() {
  const acme = Array.from({ length: 120 }, (_, i) => repo('acme', `r${String(i).padStart(3, '0')}`))
  const globex = [repo('globex', 'hours')]
  const calls: string[] = []
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  const fetchFn: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    calls.push(`${url.pathname}${url.search}`)
    const auth = new Headers(init?.headers).get('Authorization')
    if (auth !== 'Bearer ghu_token') return json({ message: 'Bad credentials' }, 401)
    const page = Number(url.searchParams.get('page') ?? '1')
    const per = Number(url.searchParams.get('per_page') ?? '30')
    const slice = <T>(all: T[]) => all.slice((page - 1) * per, page * per)
    if (url.pathname === '/user/installations') {
      const all = [{ id: 1 }, { id: 2 }]
      return json({ total_count: all.length, installations: slice(all) })
    }
    const m = /^\/user\/installations\/(\d+)\/repositories$/.exec(url.pathname)
    if (m) {
      const all = m[1] === '1' ? [...acme].reverse() : globex
      return json({ total_count: all.length, repositories: slice(all) })
    }
    return json({ message: 'Not Found' }, 404)
  }
  return { fetchFn, calls }
}

describe('listAppRepositories', () => {
  it('lists every repository of every installation, sorted', async () => {
    const gh = mockGitHub()
    const repos = await listAppRepositories('ghu_token', gh.fetchFn)
    expect(repos).toHaveLength(121)
    expect(repos[0]!.full_name).toBe('acme/r000')
    expect(repos[119]!.full_name).toBe('acme/r119')
    expect(repos[120]!.full_name).toBe('globex/hours')
    expect(gh.calls).toEqual(
      expect.arrayContaining([
        '/user/installations?per_page=100&page=1',
        '/user/installations/1/repositories?per_page=100&page=1',
        '/user/installations/1/repositories?per_page=100&page=2',
        '/user/installations/2/repositories?per_page=100&page=1',
      ]),
    )
    expect(gh.calls).toHaveLength(4)
  })

  it('returns an empty list without installations', async () => {
    const fetchFn: typeof fetch = async () =>
      new Response(JSON.stringify({ total_count: 0, installations: [] }), { status: 200 })
    expect(await listAppRepositories('ghu_token', fetchFn)).toEqual([])
  })

  it('reports a rejected token as an auth error', async () => {
    const gh = mockGitHub()
    await expect(listAppRepositories('ghu_revoked', gh.fetchFn)).rejects.toSatisfy((e) =>
      isStorageError(e, 'auth'),
    )
  })
})

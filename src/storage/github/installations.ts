import { GitHubClient } from './client'
import type { GitHubOwnerType, GitHubRepoInfo } from './githubAdapter'

/** A repository a Workaddict app token can reach: the app is installed and the user has access. */
export interface ReachableRepo {
  full_name: string
  owner: { login: string; type: GitHubOwnerType | string }
  default_branch: string
  private: boolean
  permissions?: GitHubRepoInfo['permissions']
}

interface InstallationPage {
  total_count: number
  installations: { id: number }[]
}

interface RepositoryPage {
  total_count: number
  repositories: ReachableRepo[]
}

const PER_PAGE = 100
/** Upper bound against a misbehaving answer; 50 pages are 5000 entries. */
const MAX_PAGES = 50

async function allPages<T>(
  load: (page: number) => Promise<{ total: number; items: T[] }>,
): Promise<T[]> {
  const out: T[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { total, items } = await load(page)
    out.push(...items)
    if (items.length < PER_PAGE || out.length >= total) break
  }
  return out
}

const byName = (a: ReachableRepo, b: ReachableRepo) =>
  a.full_name.toLowerCase().localeCompare(b.full_name.toLowerCase())

/**
 * Every repository a GitHub App user token reaches, sorted by owner and name (design D2 step 4):
 * the user's installations of the app, then each installation's repositories, all pages.
 * Errors are `StorageError`s, as for any other GitHub call.
 */
export async function listAppRepositories(
  token: string,
  fetchFn?: typeof fetch,
): Promise<ReachableRepo[]> {
  const client = new GitHubClient({ token, fetchFn })
  const installations = await allPages(async (page) => {
    const res = await client.get<InstallationPage>(
      `/user/installations?per_page=${PER_PAGE}&page=${page}`,
    )
    return { total: res.total_count, items: res.installations }
  })
  const lists = await Promise.all(
    installations.map((inst) =>
      allPages(async (page) => {
        const res = await client.get<RepositoryPage>(
          `/user/installations/${inst.id}/repositories?per_page=${PER_PAGE}&page=${page}`,
        )
        return { total: res.total_count, items: res.repositories }
      }),
    ),
  )
  // The same repository can show up through two installations only in theory; keep one.
  const seen = new Map<string, ReachableRepo>()
  for (const repo of lists.flat()) seen.set(repo.full_name.toLowerCase(), repo)
  return [...seen.values()].sort(byName)
}

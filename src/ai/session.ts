import type { Access, Member } from '../domain/types'
import type { RepoAdapter } from '../storage/repoAdapter'

/**
 * Everything an AI tool call needs: the signed-in adapter and who is using it. The MCP server
 * builds it from a token; the web app builds it from the open session.
 */
export interface Session {
  adapter: RepoAdapter
  me: Member
  access: Access
  /** Effective zone for clock times: the team zone, else this machine's zone. */
  zone(): Promise<string>
}

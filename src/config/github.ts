import { githubAppConfig, type GitHubAppConfig } from './githubApp'

/**
 * This build's GitHub App settings (design D8). An empty `clientId` means no GitHub App: only the
 * token sign-in is offered. Tests may change the fields to cover both builds.
 */
export const githubApp: GitHubAppConfig = githubAppConfig({
  VITE_GITHUB_APP_CLIENT_ID: import.meta.env.VITE_GITHUB_APP_CLIENT_ID,
  VITE_GITHUB_APP_SLUG: import.meta.env.VITE_GITHUB_APP_SLUG,
  VITE_LOGIN_HELPER_URL: import.meta.env.VITE_LOGIN_HELPER_URL,
})

export const githubAppEnabled = () => githubApp.clientId !== ''

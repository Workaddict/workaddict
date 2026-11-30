import { githubApp } from '../config/github'

/** Turns "Sign in with GitHub" on for one test (the default test build has no GitHub App). */
export function enableGitHubApp() {
  githubApp.clientId = 'Iv23-test-client'
}

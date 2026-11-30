import '@testing-library/jest-dom/vitest'
import 'fake-indexeddb/auto'
import { afterEach, beforeEach } from 'vitest'
import { githubApp } from '../config/github'
import { resetGitHubSignInForTests } from '../features/auth/githubSignIn'
import { resetChecklistForTests } from '../features/help/checklistState'
import { resetTourForTests } from '../features/help/tourStore'
import { resetVaultForTests } from '../features/profiles/vaultStore'

// The welcome dialog would cover every page test; tests of the dialog set their own state.
beforeEach(() => {
  try {
    localStorage.setItem('workaddict.tour', JSON.stringify({ status: 'declined', laterCount: 0 }))
  } catch {
    // storage mocked to fail in this test
  }
  resetTourForTests()
  resetChecklistForTests()
  // Tests run as a build without the GitHub App (token sign-in only); tests of "Sign in with
  // GitHub" turn it on with `enableGitHubApp()` from src/test/githubApp.ts.
  githubApp.clientId = ''
  githubApp.slug = 'workaddict'
  githubApp.loginHelperUrl = 'https://workaddict-login.b-lehner1.workers.dev'
  resetGitHubSignInForTests()
})

// Each test starts with a fresh vault store of this "tab".
afterEach(() => resetVaultForTests())

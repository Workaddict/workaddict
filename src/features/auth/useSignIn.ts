import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { checkLogin } from '../../storage'
import { useAuth } from './AuthContext'
import { signInAttempt, type LoginFailure, type SignInFrom } from './signInAttempt'

export interface SignInInput {
  token: string
  repo: string
  save: boolean
  from: SignInFrom
  profileId?: string
  reused?: boolean
}

/**
 * Flows that add a workspace next to the signed-in one: "Add workspace", and the setup wizard or
 * the join flow opened while signed in (design D4).
 */
export const addsWorkspace = (from: SignInFrom, signedIn: boolean) =>
  from === 'add' || (signedIn && (from === 'setup' || from === 'join'))

/** Where "Sign in with a token instead" leads for each flow. */
export function tokenPathFor(from: SignInFrom, repo?: string): string {
  const q = repo ? `?repo=${encodeURIComponent(repo).replace(/%2F/gi, '/')}` : ''
  if (from === 'join' && repo) return `/join${q}`
  if (from === 'add') return `/add-project${q}`
  if (from === 'profile' && repo) return `/replace-token${q}`
  return '/login'
}

/** Flows that always end in a saved profile. */
export const savesProfile = (input: Pick<SignInInput, 'save' | 'from'>, signedIn = false) =>
  input.save || input.from === 'profile' || addsWorkspace(input.from, signedIn)

/**
 * The fix page for a failed sign-in. Only non-secret facts go into the URL: the error, the entered
 * repository, where the form was, and what the page cannot know after a reload (owner type, reset
 * time). The token stays in `signInAttempt`.
 */
export function fixPath(input: Pick<SignInInput, 'repo' | 'from'>, failure: LoginFailure): string {
  const repo = encodeURIComponent(input.repo.trim()).replace(/%2F/gi, '/')
  let path = `/fix?e=${failure.error}&repo=${repo}&from=${input.from}`
  if (failure.ownerType === 'User') path += '&kind=user'
  if (failure.resetAt) path += `&at=${failure.resetAt.getTime()}`
  return path
}

/**
 * Checks the token and repository first and only then saves anything: signs in (or adds the
 * profile, or replaces its token), creating a device-key vault when there is none. On
 * failure the attempt is kept in memory and the app moves to the fix page for that error; a
 * signed-in profile stays signed in.
 */
export function useSignIn() {
  const { login, state } = useAuth()
  const signedIn = state.status === 'ready'
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)

  const submit = useCallback(
    async (input: SignInInput, opts: { replace?: boolean } = {}) => {
      setBusy(true)
      let failure: LoginFailure
      try {
        const res = await checkLogin({ token: input.token, repo: input.repo })
        if (res.ok) {
          await login(
            {
              mode: 'github',
              token: input.token.trim(),
              repo: res.repo.full_name,
              branch: res.repo.default_branch,
              ...(res.scopes ? { scopes: res.scopes } : {}),
              ...(res.ownerType ? { ownerType: res.ownerType } : {}),
            },
            savesProfile(input, signedIn)
              ? {
                  login: res.user.login,
                  replaceProfileId: input.from === 'profile' ? input.profileId : undefined,
                }
              : false,
          )
          signInAttempt.clear()
          navigate('/', { replace: true })
          return
        }
        failure = res
      } catch {
        failure = { ok: false, error: 'unknown' }
      } finally {
        setBusy(false)
      }
      signInAttempt.set({ ...input, failure })
      navigate(fixPath(input, failure), { replace: opts.replace })
    },
    [login, navigate, signedIn],
  )

  return { submit, busy }
}

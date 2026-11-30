import { useEffect, useState } from 'react'
import { githubLinks } from './githubLinks'
import { isLogin } from './names'
import { lookupAccountId } from './publicGitHub'

/**
 * The installation link of the Workaddict app for `owner`: the plain link at first, then the one
 * that opens that account directly once its id is known (design D4).
 */
export function useAppInstallLink(owner?: string): string {
  const valid = !!owner && isLogin(owner)
  const [found, setFound] = useState<{ owner: string; id: number } | null>(null)
  useEffect(() => {
    if (!valid || !owner) return
    let live = true
    void lookupAccountId(owner).then((id) => {
      if (live && id !== null) setFound({ owner, id })
    })
    return () => {
      live = false
    }
  }, [owner, valid])
  return githubLinks.appInstall(found && found.owner === owner ? found.id : undefined)
}

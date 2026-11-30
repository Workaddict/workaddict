import { describe, expect, it } from 'vitest'
import { fakeDevice, settle, TEST_ITERATIONS } from './testVault'
import {
  emptyVault,
  openVault,
  parseVault,
  removeProfile,
  saveProfile,
  sealVault,
  type NewToken,
  type VaultData,
} from './vault'
import { deriveKey, newKdf } from './vaultCrypto'
import { LEGACY_MODE_KEY, PASSWORD_ASKED_KEY } from './vaultStore'
import { VAULT_KEY } from './vaultSync'

const PASS = 'correct horse battery'
const acme: NewToken = {
  token: 'github_pat_acme',
  owner: 'acme',
  login: 'alice',
  kind: 'fineGrained',
}
const globex: NewToken = { ...acme, token: 'github_pat_globex', owner: 'globex' }

const withAcme = (): VaultData =>
  saveProfile(emptyVault(), { repo: 'acme/time-data', branch: 'main' }, acme)[0]

const stored = (device: ReturnType<typeof fakeDevice>) => {
  const parsed = parseVault(device.storage.get(VAULT_KEY))
  if (!parsed.ok) throw new Error('no vault')
  return parsed.blob
}

/** A vault as versions before the device key wrote it (format v1, PBKDF2 passphrase). */
async function seedV1(device: ReturnType<typeof fakeDevice>, mode: 'ask' | 'stay') {
  const kdf = newKdf(TEST_ITERATIONS)
  const key = await deriveKey(PASS, kdf)
  const blob = { ...(await sealVault(key, kdf, withAcme(), 3)), v: 1 }
  device.storage.set(VAULT_KEY, JSON.stringify(blob))
  if (mode === 'stay') {
    device.storage.set(LEGACY_MODE_KEY, 'stay')
    device.setStoredKey(key)
  }
  return key
}

describe('vault store: device key', () => {
  it('creates a device vault that opens after a restart without a prompt', async () => {
    const device = fakeDevice()
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot()).toMatchObject({ ready: true, status: 'none' })

    await tab.create(withAcme())
    expect(tab.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(stored(device)).toMatchObject({ v: 2, kdf: { name: 'device' } })
    expect(device.storedKey()?.extractable).toBe(false)

    const afterRestart = device.tab()
    await afterRestart.init()
    expect(afterRestart.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(afterRestart.getSnapshot().data?.profiles.map((p) => p.repo)).toEqual(['acme/time-data'])
  })

  it('keeps no key material and no secrets in localStorage', async () => {
    const device = fakeDevice()
    await device.tab().create(withAcme())
    const text = [...device.storage.values()].join('\n')
    for (const secret of ['github_pat', 'acme', 'alice', 'salt']) expect(text).not.toContain(secret)
  })

  it('does not lock a device vault', async () => {
    const device = fakeDevice()
    const tab = device.tab()
    await tab.create()
    await tab.lock()
    expect(tab.getSnapshot().status).toBe('unlocked')
    expect(device.storedKey()).toBeDefined()
  })

  it('reports a vault whose device key is missing as unreadable', async () => {
    const device = fakeDevice()
    await device.tab().create(withAcme())
    device.setStoredKey(undefined)
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot()).toMatchObject({ ready: true, status: 'unreadable', data: null })

    // A saved sign-in replaces the unreadable vault.
    await tab.create(withAcme())
    const next = device.tab()
    await next.init()
    expect(next.getSnapshot().status).toBe('unlocked')
  })

  it('reports a vault whose device key does not fit as unreadable', async () => {
    const device = fakeDevice()
    await device.tab().create(withAcme())
    const other = fakeDevice()
    await other.tab().create()
    device.setStoredKey(other.storedKey())
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot().status).toBe('unreadable')
  })

  it('writes nothing when the browser cannot store the key', async () => {
    const device = fakeDevice({ keysFail: true })
    const tab = device.tab()
    await tab.init()
    await expect(tab.create(withAcme())).rejects.toThrow()
    expect(device.storage.get(VAULT_KEY)).toBeUndefined()
    expect(tab.getSnapshot().status).toBe('none')
  })

  it('opens a new device vault in another tab from IndexedDB', async () => {
    const device = fakeDevice({ channel: false })
    const a = device.tab()
    const b = device.tab()
    await a.init()
    await b.init()
    await a.create(withAcme())
    await settle()
    expect(b.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
  })

  it('shows changes from another tab without a reload', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create()
    await settle()
    await a.update((d) => saveProfile(d, { repo: 'globex/hours', branch: 'main' }, globex)[0])
    await settle()
    expect(b.getSnapshot().data?.profiles.map((p) => p.repo)).toEqual(['globex/hours'])
  })

  it('keeps both changes of concurrent writes', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create()
    await settle()
    await Promise.all([
      a.update((d) => saveProfile(d, { repo: 'acme/time-data', branch: 'main' }, acme)[0]),
      b.update((d) => saveProfile(d, { repo: 'globex/hours', branch: 'main' }, globex)[0]),
    ])
    await settle()
    const repos = (s: typeof a) =>
      s
        .getSnapshot()
        .data?.profiles.map((p) => p.repo)
        .sort()
    expect(repos(a)).toEqual(['acme/time-data', 'globex/hours'])
    expect(repos(b)).toEqual(['acme/time-data', 'globex/hours'])
  })

  it('removes the token with the last profile using it', async () => {
    const device = fakeDevice()
    const a = device.tab()
    await a.create()
    const data = await a.update(
      (d) => saveProfile(d, { repo: 'globex/hours', branch: 'main' }, globex)[0],
    )
    const after = await a.update((d) => removeProfile(d, data.profiles[0]!.id))
    expect(after.tokens).toEqual([])
  })

  it('adopt replaces the vault under a new device key', async () => {
    const device = fakeDevice()
    const a = device.tab()
    await a.create()
    await a.setPassword(PASS)
    await a.adopt(withAcme())
    expect(a.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(device.storedKey()).toBeDefined()
    const next = device.tab()
    await next.init()
    expect(next.getSnapshot().data?.profiles).toHaveLength(1)
  })
})

describe('vault store: password', () => {
  it('setPassword deletes the stored key and asks after a restart', async () => {
    const device = fakeDevice()
    const tab = device.tab()
    await tab.create(withAcme())
    await tab.setPassword(PASS)
    expect(device.storedKey()).toBeUndefined()
    expect(tab.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'password' })
    expect(stored(device)).toMatchObject({ v: 2, kdf: { name: 'PBKDF2' } })

    tab.dispose() // all tabs closed
    const afterRestart = device.tab()
    await afterRestart.init()
    expect(afterRestart.getSnapshot()).toMatchObject({ status: 'locked', protection: 'password' })
    expect(await afterRestart.unlock('wrong password')).toBe(false)
    expect(afterRestart.getSnapshot().status).toBe('locked')
    expect(await afterRestart.unlock(PASS)).toBe(true)
    expect(afterRestart.getSnapshot().data?.profiles).toHaveLength(1)
    expect(afterRestart.getSnapshot().askKeepPassword).toBe(false)
  })

  it('keeps other tabs unlocked when a password is set', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create()
    await settle()
    await a.setPassword(PASS)
    await settle()
    expect(b.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'password' })
    await b.update((d) => d)
  })

  it('locks every tab', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create()
    await a.setPassword(PASS)
    await settle()
    expect(b.getSnapshot().status).toBe('unlocked')
    const events: string[] = []
    b.onEvent((e) => events.push(e))
    await a.lock()
    await settle()
    expect(a.getSnapshot().status).toBe('locked')
    expect(b.getSnapshot().status).toBe('locked')
    expect(events).toContain('locked')
  })

  it('shares the unlocked state with a new tab', async () => {
    const device = fakeDevice()
    const a = device.tab()
    await a.create()
    await a.setPassword(PASS)
    const b = device.tab()
    await b.init()
    expect(b.getSnapshot().status).toBe('unlocked')
  })

  it('a tab without BroadcastChannel asks on its own', async () => {
    const device = fakeDevice({ channel: false })
    const a = device.tab()
    await a.create()
    await a.setPassword(PASS)
    const b = device.tab()
    await b.init()
    expect(b.getSnapshot().status).toBe('locked')
  })

  it('changes the password and keeps other tabs unlocked', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create()
    await a.setPassword(PASS)
    await settle()
    expect(await a.changePassword('wrong', 'new password!')).toBe(false)
    expect(await a.changePassword(PASS, 'new password!')).toBe(true)
    await settle()
    expect(b.getSnapshot().status).toBe('unlocked')
    await b.update((d) => d)
    expect(await a.verify(PASS)).toBe(false)
    expect(await a.verify('new password!')).toBe(true)
  })

  it('removes the password: device key again, no prompt after a restart', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create(withAcme())
    await a.setPassword(PASS)
    await settle()
    expect(await a.removePassword('wrong')).toBe(false)
    expect(a.getSnapshot().protection).toBe('password')
    expect(await a.removePassword(PASS)).toBe(true)
    expect(a.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
    expect(device.storedKey()).toBeDefined()
    await settle()
    expect(b.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })

    const afterRestart = device.tab()
    await afterRestart.init()
    expect(afterRestart.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
  })

  it('forget removes everything and tells other tabs', async () => {
    const device = fakeDevice()
    const a = device.tab()
    const b = device.tab()
    await a.create()
    await settle()
    const events: string[] = []
    b.onEvent((e) => events.push(e))
    await a.forget()
    await settle()
    expect(device.storage.size).toBe(0)
    expect(device.storedKey()).toBeUndefined()
    expect(b.getSnapshot().status).toBe('none')
    expect(events).toContain('forgotten')
  })
})

describe('vault store: export', () => {
  it('seals the workspaces under the file password in the v1 shape', async () => {
    const device = fakeDevice()
    const tab = device.tab()
    await tab.create(withAcme())
    const file = await tab.exportFile('blue river lamp')
    expect(file).toMatchObject({ v: 1, kdf: { name: 'PBKDF2' } })
    expect(file.rev).toBeUndefined()
    const text = JSON.stringify(file)
    for (const secret of ['github_pat', 'acme', 'time-data']) expect(text).not.toContain(secret)
    if (file.kdf.name !== 'PBKDF2') throw new Error('not a password file')
    const opened = await openVault(await deriveKey('blue river lamp', file.kdf), file)
    expect(opened?.profiles.map((p) => p.repo)).toEqual(['acme/time-data'])
  })
})

describe('vault store: migration of v1 vaults', () => {
  it('moves a "stay unlocked" vault to a device key without asking', async () => {
    const device = fakeDevice()
    const oldKey = await seedV1(device, 'stay')
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot()).toMatchObject({
      status: 'unlocked',
      protection: 'device',
      askKeepPassword: false,
    })
    expect(stored(device)).toMatchObject({ v: 2, kdf: { name: 'device' } })
    expect(device.storedKey()).not.toBe(oldKey)
    expect(device.storage.get(LEGACY_MODE_KEY)).toBeUndefined()
    expect(device.storage.get(PASSWORD_ASKED_KEY)).toBeUndefined()
  })

  it('keeps the passphrase of an "ask on every visit" vault and asks once', async () => {
    const device = fakeDevice()
    await seedV1(device, 'ask')
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot()).toMatchObject({ status: 'locked', protection: 'password' })
    expect(device.storage.get(PASSWORD_ASKED_KEY)).toBe('pending')

    expect(await tab.unlock(PASS)).toBe(true)
    expect(tab.getSnapshot().askKeepPassword).toBe(true)
    await tab.answerPasswordQuestion('keep')
    expect(tab.getSnapshot()).toMatchObject({ askKeepPassword: false, protection: 'password' })
    expect(device.storage.get(PASSWORD_ASKED_KEY)).toBe('done')

    // Asked once only.
    tab.dispose()
    const next = device.tab()
    await next.init()
    expect(next.getSnapshot().status).toBe('locked')
    await next.unlock(PASS)
    expect(next.getSnapshot().askKeepPassword).toBe(false)
  })

  it('removes the password when the user chooses so after the migration', async () => {
    const device = fakeDevice()
    await seedV1(device, 'ask')
    const tab = device.tab()
    await tab.init()
    await tab.unlock(PASS)
    await tab.answerPasswordQuestion('remove')
    expect(tab.getSnapshot()).toMatchObject({ protection: 'device', askKeepPassword: false })

    const next = device.tab()
    await next.init()
    expect(next.getSnapshot()).toMatchObject({ status: 'unlocked', protection: 'device' })
  })

  it('treats a "stay unlocked" vault without its key as a password vault', async () => {
    const device = fakeDevice()
    await seedV1(device, 'stay')
    device.setStoredKey(undefined)
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot()).toMatchObject({ status: 'locked', protection: 'password' })
    expect(device.storage.get(LEGACY_MODE_KEY)).toBeUndefined()
    expect(await tab.unlock(PASS)).toBe(true)
    expect(tab.getSnapshot().askKeepPassword).toBe(true)
  })

  it('keeps a "stay unlocked" vault as it is when IndexedDB refuses the new key', async () => {
    const device = fakeDevice({ keysFail: true })
    await seedV1(device, 'stay')
    const tab = device.tab()
    await tab.init()
    expect(tab.getSnapshot().status).toBe('unlocked')
    expect(stored(device).v).toBe(1)
    expect(device.storage.get(LEGACY_MODE_KEY)).toBe('stay')
  })
})

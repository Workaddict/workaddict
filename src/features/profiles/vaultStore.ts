import { useSyncExternalStore } from 'react'
import {
  emptyVault,
  isPasswordKdf,
  openVault,
  parseVault,
  protectionOf,
  sealExport,
  sealVault,
  type VaultBlob,
  type VaultData,
  type VaultKdf,
  type VaultProtection,
} from './vault'
import { deriveKey, makeCheck, newDeviceKey, newKdf } from './vaultCrypto'
import { browserEnv, KEY_WAIT_MS, VAULT_KEY, type VaultEnv, type VaultMessage } from './vaultSync'

/**
 * The workspace vault of this browser: create, unlock, lock, read-modify-write under a cross-tab
 * lock, set/change/remove the password, export, reset. One instance per tab.
 *
 * Two protections: a random device key kept in IndexedDB (the default, no prompt) or an optional
 * password. Tabs of a password vault share the unlocked key over the channel; tabs of a device
 * vault each load the key from IndexedDB.
 */

/** Unlock mode of v1 vaults ("stay" or absent); read and removed by the migration only. */
export const LEGACY_MODE_KEY = 'workaddict.vaultUnlock'
/**
 * The one-time "Keep password / Remove password" question for vaults that used "Ask on every
 * visit" before: `pending` until answered, then `done`.
 */
export const PASSWORD_ASKED_KEY = 'workaddict.passwordAsked'

/** `unreadable`: a device vault whose key is missing or does not fit (IndexedDB was cleared). */
export type VaultStatus = 'none' | 'locked' | 'unlocked' | 'unreadable'

export interface VaultSnapshot {
  /** False until startup found out whether the vault can be unlocked without a prompt. */
  ready: boolean
  status: VaultStatus
  /** Decrypted contents while unlocked. */
  data: VaultData | null
  /** How the vault is protected; `device` when there is no vault. */
  protection: VaultProtection
  /** This tab unlocked a migrated "Ask on every visit" vault: ask once to keep or remove the password. */
  askKeepPassword: boolean
}

/** What happened, for listeners that react to more than the snapshot (other tabs locking etc.). */
export type VaultEvent = 'unlocked' | 'locked' | 'changed' | 'forgotten'

export class VaultLockedError extends Error {
  constructor() {
    super('The workspace vault is locked')
  }
}

export interface VaultStore {
  getSnapshot(): VaultSnapshot
  subscribe(fn: () => void): () => void
  onEvent(fn: (e: VaultEvent) => void): () => void
  /** Startup: migrate v1 vaults, unlock from IndexedDB or from another tab when possible. Idempotent. */
  init(): Promise<void>
  /**
   * A new vault under a new device key, replacing any existing one. Throws when the browser cannot
   * store the key; then nothing is written.
   */
  create(data?: VaultData): Promise<void>
  /** False for a wrong password; the vault stays locked and unchanged. */
  unlock(password: string): Promise<boolean>
  /** Password vaults only: forgets the key in every tab. */
  lock(): Promise<void>
  update(fn: (data: VaultData) => VaultData): Promise<VaultData>
  /** True when `password` opens a password vault. */
  verify(password: string): Promise<boolean>
  /** Device → password. Deletes the stored device key. */
  setPassword(password: string): Promise<void>
  /** False for a wrong current password. */
  changePassword(current: string, next: string): Promise<boolean>
  /** Password → device. False for a wrong current password. */
  removePassword(current: string): Promise<boolean>
  /** Answers the one-time question after a migrated "Ask on every visit" vault was unlocked. */
  answerPasswordQuestion(choice: 'keep' | 'remove'): Promise<void>
  /** Removes the vault and the stored key; other tabs sign out ("Forget all", "Reset"). */
  forget(): Promise<void>
  /** The workspaces sealed under a file password, in the v1 export shape. */
  exportFile(password: string): Promise<VaultBlob>
  /** Makes imported workspaces this device's vault under a new device key, replacing any existing one. */
  adopt(data: VaultData): Promise<void>
  /** Stops listening to other tabs (tests). */
  dispose(): void
}

export function createVaultStore(env: VaultEnv, opts: { iterations?: number } = {}): VaultStore {
  let key: CryptoKey | null = null
  /** The password just typed to unlock a migrated vault; kept only for the one-time question. */
  let questionPassword: string | null = null
  let snapshot: VaultSnapshot = {
    ready: false,
    status: 'none',
    data: null,
    protection: 'device',
    askKeepPassword: false,
  }
  const listeners = new Set<() => void>()
  const eventListeners = new Set<(e: VaultEvent) => void>()
  let initPromise: Promise<void> | null = null
  let keyArrived: (() => void) | null = null

  const setSnapshot = (patch: Partial<VaultSnapshot>) => {
    snapshot = { ...snapshot, ...patch }
    listeners.forEach((l) => l())
  }
  const emit = (e: VaultEvent) => eventListeners.forEach((l) => l(e))
  const post = (msg: VaultMessage) => env.channel?.post(msg)

  const readBlob = (): VaultBlob | null => {
    const raw = env.storage.get(VAULT_KEY)
    if (!raw) return null
    const parsed = parseVault(raw)
    return parsed.ok ? parsed.blob : null
  }
  const writeBlob = (blob: VaultBlob) => env.storage.set(VAULT_KEY, JSON.stringify(blob))
  const protectionNow = (): VaultProtection => {
    const blob = readBlob()
    return blob ? protectionOf(blob.kdf) : 'device'
  }

  /** Status without a key. */
  const keylessStatus = (): VaultStatus => {
    const blob = readBlob()
    if (!blob) return 'none'
    return protectionOf(blob.kdf) === 'device' ? 'unreadable' : 'locked'
  }

  const clearQuestion = () => {
    questionPassword = null
    if (snapshot.askKeepPassword) setSnapshot({ askKeepPassword: false })
  }

  const dropKey = () => {
    key = null
    questionPassword = null
    setSnapshot({
      status: keylessStatus(),
      data: null,
      protection: protectionNow(),
      askKeepPassword: false,
    })
  }

  /** Takes a key (from IndexedDB, another tab or a password) if it opens the current vault. */
  const adoptKey = async (candidate: CryptoKey): Promise<boolean> => {
    const blob = readBlob()
    if (!blob) return false
    const data = await openVault(candidate, blob)
    if (!data) return false
    const wasUnlocked = snapshot.status === 'unlocked'
    key = candidate
    setSnapshot({ status: 'unlocked', data, protection: protectionOf(blob.kdf) })
    emit(wasUnlocked ? 'changed' : 'unlocked')
    keyArrived?.()
    return true
  }

  /** Asks an unlocked tab for the key of a password vault. */
  const requestKey = async () => {
    if (!env.channel || key) return
    const arrived = new Promise<void>((resolve) => (keyArrived = resolve))
    post({ type: 'key-request' })
    await Promise.race([arrived, env.wait(KEY_WAIT_MS)])
    keyArrived = null
  }

  /** Finds a key for the vault as it is now: the stored device key or one from another tab. */
  const recoverKey = async (blob: VaultBlob): Promise<boolean> => {
    if (protectionOf(blob.kdf) === 'device') {
      const stored = await env.keys.get()
      return !!stored && (await adoptKey(stored))
    }
    await requestKey()
    return !!key
  }

  /** Re-reads the vault after another tab wrote it. */
  const refresh = async () => {
    const blob = readBlob()
    if (!blob) {
      if (key || snapshot.status !== 'none') {
        key = null
        questionPassword = null
        setSnapshot({ status: 'none', data: null, protection: 'device', askKeepPassword: false })
        emit('forgotten')
      }
      return
    }
    const data = key ? await openVault(key, blob) : null
    if (data) {
      setSnapshot({ data, protection: protectionOf(blob.kdf) })
      emit('changed')
      return
    }
    // Re-encrypted under a key this tab does not have yet (new device key or new password).
    // A locked tab of a password vault waits for the key message instead of asking on every write.
    const hadKey = !!key
    key = null
    if ((hadKey || protectionOf(blob.kdf) === 'device') && (await recoverKey(blob))) return
    dropKey()
    if (hadKey) emit('locked')
  }

  /** Seals `data` under `newKey`/`kdf` as the next revision of the vault. */
  const reseal = async (
    newKey: CryptoKey,
    kdf: VaultKdf,
    data: VaultData,
    blob: VaultBlob | null,
  ) => writeBlob(await sealVault(newKey, kdf, data, (blob?.rev ?? 0) + 1, await makeCheck(newKey)))

  /** Puts a new device key in place of whatever the vault had. */
  const sealUnderDeviceKey = async (data: VaultData): Promise<CryptoKey> => {
    const newKey = await newDeviceKey()
    // Store the key first: if the browser refuses, the vault stays as it was.
    await env.keys.set(newKey)
    await env.withLock(async () => reseal(newKey, { name: 'device' }, data, readBlob()))
    return newKey
  }

  const becomeUnlocked = (newKey: CryptoKey, data: VaultData, event: VaultEvent) => {
    key = newKey
    setSnapshot({
      ready: true,
      status: 'unlocked',
      data,
      protection: protectionNow(),
      askKeepPassword: questionPassword !== null,
    })
    emit(event)
  }

  /** Opens the vault with `password`; null for a wrong password or a device vault. */
  const openWithPassword = async (password: string, blob: VaultBlob | null) => {
    if (!blob || !isPasswordKdf(blob.kdf)) return null
    const candidate = await deriveKey(password, blob.kdf)
    const data = await openVault(candidate, blob)
    return data ? { key: candidate, data } : null
  }

  /**
   * v1 vaults (design D5): "stay" with a working stored key moves to a device key; "ask", or
   * "stay" without a usable key, keeps the passphrase as the password and asks once later.
   */
  const migrateV1 = async (blob: VaultBlob): Promise<void> => {
    const stay = env.storage.get(LEGACY_MODE_KEY) === 'stay'
    if (stay) {
      const stored = await env.keys.get()
      const data = stored ? await openVault(stored, blob) : null
      if (stored && data) {
        try {
          const newKey = await sealUnderDeviceKey(data)
          env.storage.remove(LEGACY_MODE_KEY)
          key = newKey
          setSnapshot({ status: 'unlocked', data, protection: 'device' })
          emit('unlocked')
          return
        } catch {
          // IndexedDB refuses the new key: keep the old vault and its key, try again next start.
          await adoptKey(stored)
          return
        }
      }
    }
    env.storage.remove(LEGACY_MODE_KEY)
    await env.keys.remove()
    if (env.storage.get(PASSWORD_ASKED_KEY) !== 'done')
      env.storage.set(PASSWORD_ASKED_KEY, 'pending')
  }

  const onMessage = (msg: VaultMessage) => {
    switch (msg.type) {
      case 'key-request':
        if (key && snapshot.protection === 'password') post({ type: 'key', key })
        break
      case 'key':
        if (msg.key !== key) void adoptKey(msg.key)
        break
      case 'locked':
        if (key && snapshot.protection === 'password') {
          dropKey()
          emit('locked')
        }
        break
      case 'changed':
        void refresh()
        break
      case 'forget':
        key = null
        questionPassword = null
        setSnapshot({ status: 'none', data: null, protection: 'device', askKeepPassword: false })
        emit('forgotten')
        break
    }
  }
  const unsubscribe = [
    env.channel?.subscribe(onMessage),
    env.onStorage(VAULT_KEY, () => void refresh()),
  ]

  const store: VaultStore = {
    getSnapshot: () => snapshot,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    onEvent(fn) {
      eventListeners.add(fn)
      return () => eventListeners.delete(fn)
    },

    init() {
      initPromise ??= (async () => {
        // Created or unlocked before startup finished.
        if (key) return setSnapshot({ ready: true })
        const blob = readBlob()
        if (!blob) {
          setSnapshot({ ready: true, status: 'none', protection: 'device' })
          return
        }
        setSnapshot({ status: 'locked', protection: protectionOf(blob.kdf) })
        if (blob.v < 2) await migrateV1(blob)
        if (!key) {
          const current = readBlob()
          if (current) await recoverKey(current)
        }
        if (!key) dropKey()
        setSnapshot({ ready: true })
      })()
      return initPromise
    },

    async create(data = emptyVault()) {
      const newKey = await sealUnderDeviceKey(data)
      env.storage.remove(LEGACY_MODE_KEY)
      env.storage.remove(PASSWORD_ASKED_KEY)
      questionPassword = null
      becomeUnlocked(newKey, data, 'unlocked')
    },

    async unlock(password) {
      const blob = readBlob()
      const opened = await openWithPassword(password, blob)
      if (!opened) return false
      if (env.storage.get(PASSWORD_ASKED_KEY) === 'pending') questionPassword = password
      becomeUnlocked(opened.key, opened.data, 'unlocked')
      post({ type: 'key', key: opened.key })
      return true
    },

    async lock() {
      if (snapshot.protection !== 'password') return
      key = null
      questionPassword = null
      setSnapshot({ status: keylessStatus(), data: null, askKeepPassword: false })
      emit('locked')
      post({ type: 'locked' })
    },

    async update(fn) {
      return env.withLock(async () => {
        const blob = readBlob()
        if (!blob || !key) throw new VaultLockedError()
        const current = await openVault(key, blob)
        if (!current) {
          dropKey()
          emit('locked')
          throw new VaultLockedError()
        }
        const next = fn(current)
        const rev = (blob.rev ?? 0) + 1
        writeBlob(await sealVault(key, blob.kdf, next, rev, blob.check))
        setSnapshot({ data: next })
        emit('changed')
        post({ type: 'changed', rev })
        return next
      })
    },

    async verify(password) {
      return (await openWithPassword(password, readBlob())) !== null
    },

    async setPassword(password) {
      const done = await env.withLock(async () => {
        const blob = readBlob()
        if (!blob || !key) throw new VaultLockedError()
        const data = await openVault(key, blob)
        if (!data) throw new VaultLockedError()
        const kdf = newKdf(opts.iterations)
        const newKey = await deriveKey(password, kdf)
        await reseal(newKey, kdf, data, blob)
        return { newKey, data }
      })
      await env.keys.remove()
      env.storage.set(PASSWORD_ASKED_KEY, 'done')
      clearQuestion()
      becomeUnlocked(done.newKey, done.data, 'changed')
      // Other tabs stay unlocked with the new key.
      post({ type: 'key', key: done.newKey })
    },

    async changePassword(current, next) {
      const done = await env.withLock(async () => {
        const blob = readBlob()
        const opened = await openWithPassword(current, blob)
        if (!opened) return null
        const kdf = newKdf(opts.iterations)
        const newKey = await deriveKey(next, kdf)
        await reseal(newKey, kdf, opened.data, blob)
        return { newKey, data: opened.data }
      })
      if (!done) return false
      becomeUnlocked(done.newKey, done.data, 'changed')
      post({ type: 'key', key: done.newKey })
      return true
    },

    async removePassword(current) {
      const opened = await openWithPassword(current, readBlob())
      if (!opened) return false
      const newKey = await sealUnderDeviceKey(opened.data)
      env.storage.set(PASSWORD_ASKED_KEY, 'done')
      clearQuestion()
      becomeUnlocked(newKey, opened.data, 'changed')
      // Other tabs pick up the new device key from IndexedDB when they see the change.
      post({ type: 'changed', rev: readBlob()?.rev ?? 0 })
      return true
    },

    async answerPasswordQuestion(choice) {
      const password = questionPassword
      if (choice === 'remove' && password) {
        if (await store.removePassword(password)) return
      }
      env.storage.set(PASSWORD_ASKED_KEY, 'done')
      clearQuestion()
    },

    async forget() {
      key = null
      questionPassword = null
      env.storage.remove(VAULT_KEY)
      env.storage.remove(LEGACY_MODE_KEY)
      env.storage.remove(PASSWORD_ASKED_KEY)
      await env.keys.remove()
      setSnapshot({ status: 'none', data: null, protection: 'device', askKeepPassword: false })
      emit('forgotten')
      post({ type: 'forget' })
    },

    async exportFile(password) {
      const data = snapshot.status === 'unlocked' ? snapshot.data : null
      if (!data) throw new VaultLockedError()
      const kdf = newKdf(opts.iterations)
      return sealExport(await deriveKey(password, kdf), kdf, data)
    },

    async adopt(data) {
      const newKey = await sealUnderDeviceKey(data)
      env.storage.remove(LEGACY_MODE_KEY)
      env.storage.remove(PASSWORD_ASKED_KEY)
      questionPassword = null
      becomeUnlocked(newKey, data, 'unlocked')
      post({ type: 'changed', rev: readBlob()?.rev ?? 0 })
    },

    dispose() {
      unsubscribe.forEach((u) => u?.())
    },
  }
  return store
}

// ---- the tab's vault ------------------------------------------------------------

let instance: VaultStore | null = null

export function getVault(): VaultStore {
  instance ??= createVaultStore(browserEnv())
  return instance
}

/** Tests start every case with a fresh store (and may pass a fake environment). */
export function resetVaultForTests(store: VaultStore | null = null) {
  instance?.dispose()
  instance = store
}

/** The vault state of this tab, re-rendered on changes from any tab. */
export function useVault(): VaultSnapshot & { vault: VaultStore } {
  const vault = getVault()
  const snapshot = useSyncExternalStore(vault.subscribe, vault.getSnapshot)
  return { ...snapshot, vault }
}

import { useState, type FormEvent } from 'react'
import { Modal } from '../../components/Modal'
import { format } from '../../domain/zoned'
import { downloadJson } from '../export/download'
import { useI18n } from '../../i18n'
import {
  importConflicts,
  isPasswordKdf,
  mergeImport,
  openVault,
  parseVault,
  type ImportConflict,
  type VaultBlob,
  type VaultData,
} from './vault'
import { deriveKey } from './vaultCrypto'
import { NewPasswordForm } from './VaultForms'
import { useVault } from './vaultStore'

const exportFileName = (now = new Date()) =>
  `workaddict-workspaces-${format(now, 'yyyy-MM-dd')}.json`

/**
 * "Export workspaces": a file password, entered twice, then the workspaces sealed under it. The
 * file password is independent of the vault's own protection.
 */
export function ExportDialog({ onClose }: { onClose: () => void }) {
  const { t } = useI18n()
  const { vault } = useVault()

  return (
    <Modal title={t('profiles.exportTitle')} onClose={onClose}>
      <NewPasswordForm
        intro={
          <p className="banner banner-warning small" role="note">
            {t('profiles.exportWarning')}
          </p>
        }
        label={t('profiles.filePassword')}
        submitLabel={t('profiles.export')}
        onCancel={onClose}
        onSubmit={async (password) => {
          downloadJson(await vault.exportFile(password), exportFileName())
          onClose()
        }}
      />
    </Modal>
  )
}

type ImportStep =
  | { name: 'file' }
  | { name: 'password'; blob: VaultBlob }
  | { name: 'merge'; imported: VaultData; conflicts: ImportConflict[] }

/**
 * "Import workspaces": without an unlocked vault the file becomes this device's vault (under a new
 * device key); with an unlocked vault the workspaces are merged by repository and the vault's
 * protection stays as it is.
 */
export function ImportDialog({
  onClose,
  onImported,
}: {
  onClose: () => void
  onImported?: () => void
}) {
  const { t } = useI18n()
  const { status, data, vault } = useVault()
  const [step, setStep] = useState<ImportStep>({ name: 'file' })
  const [error, setError] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [useImported, setUseImported] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)

  const done = () => {
    onImported?.()
    onClose()
  }

  const readFile = async (file: File | undefined) => {
    setError(null)
    if (!file) return
    const parsed = parseVault(await file.text())
    if (!parsed.ok) return setError(t(`profiles.importErrors.${parsed.error}`))
    // A copy of a device vault, not an export: it cannot be opened anywhere else.
    if (!isPasswordKdf(parsed.blob.kdf)) return setError(t('profiles.importErrors.format'))
    setStep({ name: 'password', blob: parsed.blob })
  }

  const checkPassword = async (e: FormEvent, blob: VaultBlob) => {
    e.preventDefault()
    if (!isPasswordKdf(blob.kdf)) return
    setBusy(true)
    setError(null)
    try {
      const imported = await openVault(await deriveKey(password, blob.kdf), blob)
      if (!imported) return setError(t('profiles.importErrors.password'))
      if (status === 'unlocked' && data) {
        setStep({ name: 'merge', imported, conflicts: importConflicts(data, imported) })
        return
      }
      await vault.adopt(imported)
      done()
    } catch {
      setError(t('profiles.importErrors.notSaved'))
    } finally {
      setBusy(false)
    }
  }

  const merge = async (imported: VaultData) => {
    setBusy(true)
    try {
      await vault.update((d) => mergeImport(d, imported, useImported))
      done()
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal title={t('profiles.importTitle')} onClose={onClose} dismissible={!busy}>
      <div className="stack">
        {step.name === 'file' && (
          <>
            <p className="muted small">{t('profiles.importIntro')}</p>
            {status === 'locked' && (
              <p className="banner banner-warning small" role="note">
                {t('profiles.importReplacesLocked')}
              </p>
            )}
            <label className="field">
              <span>{t('profiles.importFile')}</span>
              <input
                type="file"
                accept="application/json,.json"
                onChange={(e) => void readFile(e.target.files?.[0])}
              />
            </label>
          </>
        )}

        {step.name === 'password' && (
          <form className="stack" onSubmit={(e) => void checkPassword(e, step.blob)}>
            <label className="field">
              <span>{t('profiles.filePassword')}</span>
              <input
                className="input"
                type="password"
                required
                autoComplete="off"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <div className="modal-actions">
              <button className="btn btn-primary" disabled={busy}>
                {busy ? t('profiles.working') : t('profiles.import')}
              </button>
            </div>
          </form>
        )}

        {step.name === 'merge' && (
          <>
            <p className="muted small">
              {t('profiles.importMergeIntro', { count: step.imported.profiles.length })}
            </p>
            {step.conflicts.map((c) => {
              const k = c.repo.toLowerCase()
              return (
                <fieldset key={k} className="choice-group">
                  <legend>{t('profiles.importConflict', { repo: c.repo })}</legend>
                  <label className="choice">
                    <input
                      type="radio"
                      name={`conflict-${k}`}
                      checked={!useImported[k]}
                      onChange={() => setUseImported((u) => ({ ...u, [k]: false }))}
                    />
                    <span>{t('profiles.keepLocal')}</span>
                  </label>
                  <label className="choice">
                    <input
                      type="radio"
                      name={`conflict-${k}`}
                      checked={!!useImported[k]}
                      onChange={() => setUseImported((u) => ({ ...u, [k]: true }))}
                    />
                    <span>{t('profiles.useImported')}</span>
                  </label>
                </fieldset>
              )
            })}
            <div className="modal-actions">
              <button
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void merge(step.imported)}
              >
                {t('profiles.import')}
              </button>
            </div>
          </>
        )}

        {error && (
          <div className="banner banner-warning" role="alert">
            {error}
          </div>
        )}
        {step.name !== 'merge' && (
          <div className="modal-actions">
            <button type="button" className="btn" onClick={onClose}>
              {t('common.cancel')}
            </button>
          </div>
        )}
      </div>
    </Modal>
  )
}

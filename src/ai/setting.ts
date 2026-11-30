import { useSyncExternalStore } from 'react'
import { readPref, writePref } from '../prefs'

/**
 * The per-browser opt-in for the browser AI tools (beta). Shared by the Settings toggle, the
 * header chip and the tools themselves, and kept in sync across this browser's tabs.
 */
const KEY = 'workaddict.prefs.browserAiTools'
const listeners = new Set<() => void>()

export function getBrowserAiTools(): boolean {
  return readPref('browserAiTools') === 'on'
}

export function setBrowserAiTools(on: boolean) {
  writePref('browserAiTools', on ? 'on' : 'off')
  listeners.forEach((l) => l())
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) cb()
  }
  window.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(cb)
    window.removeEventListener('storage', onStorage)
  }
}

export function useBrowserAiTools(): boolean {
  return useSyncExternalStore(subscribe, getBrowserAiTools)
}

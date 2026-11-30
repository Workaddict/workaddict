import { act, renderHook } from '@testing-library/react'
import { getBrowserAiTools, setBrowserAiTools, useBrowserAiTools } from './setting'

afterEach(() => localStorage.clear())

describe('browser AI tools setting', () => {
  it('is off by default and updates every subscriber', () => {
    const a = renderHook(() => useBrowserAiTools())
    const b = renderHook(() => useBrowserAiTools())
    expect(a.result.current).toBe(false)
    act(() => setBrowserAiTools(true))
    expect(a.result.current).toBe(true)
    expect(b.result.current).toBe(true)
    expect(getBrowserAiTools()).toBe(true)
  })

  it('follows changes made in another tab', () => {
    const { result } = renderHook(() => useBrowserAiTools())
    act(() => {
      localStorage.setItem('workaddict.prefs.browserAiTools', 'on')
      window.dispatchEvent(new StorageEvent('storage', { key: 'workaddict.prefs.browserAiTools' }))
    })
    expect(result.current).toBe(true)
  })
})

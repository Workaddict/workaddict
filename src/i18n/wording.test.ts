import { describe, expect, it } from 'vitest'

const sources = {
  ...import.meta.glob<string>('/src/i18n/**/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
  ...import.meta.glob<string>('/src/features/help/content/**/*.ts', {
    query: '?raw',
    import: 'default',
    eager: true,
  }),
}

describe('wording', () => {
  it('reads the texts and the help content', () => {
    expect(Object.keys(sources)).toEqual(
      expect.arrayContaining(['/src/i18n/en.ts', '/src/i18n/de.ts']),
    )
  })

  it('says "password", never "passphrase", in the texts and the help content', () => {
    const offenders = Object.entries(sources)
      .filter(([path]) => !path.endsWith('.test.ts'))
      .filter(([, text]) => /passphrase/i.test(text))
      .map(([path]) => path)
    expect(offenders).toEqual([])
  })
})

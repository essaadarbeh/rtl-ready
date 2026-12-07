import { describe, expect, it } from 'vitest'
import { screenshotFilename } from '../../src/node/run.js'

describe('screenshotFilename', () => {
  it('names screenshots from URL paths', () => {
    expect(screenshotFilename('https://example.com/')).toBe('index.png')
    expect(screenshotFilename('https://example.com/ar/checkout')).toBe('ar-checkout.png')
    expect(screenshotFilename('https://example.com/docs/rtl-guide/?tab=1')).toBe('docs-rtl-guide.png')
  })
})

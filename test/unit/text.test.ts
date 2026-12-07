import { describe, expect, it } from 'vitest'
import { isDirectionalIconName, parseFontFamily, rtlShare, unisolatedReason } from '../../src/shared/text.js'

describe('unisolatedReason', () => {
  it('flags LTR values that reorder inside RTL', () => {
    expect(unisolatedReason('+962 79 123 4567')).toBe('leading-neutral')
    expect(unisolatedReason('#launch')).toBe('leading-neutral')
    expect(unisolatedReason('@handle')).toBe('leading-neutral')
    expect(unisolatedReason('079 123 4567')).toBe('spaced-digits')
    expect(unisolatedReason('Next.js!')).toBe('trailing-punctuation')
    expect(unisolatedReason('256 GB')).toBe('latin-and-digits')
    expect(unisolatedReason('10:30 AM')).toBe('latin-and-digits')
    expect(unisolatedReason('2026 Brand')).toBe('latin-and-digits')
    expect(unisolatedReason('120 SAR')).toBe('latin-and-digits')
  })

  it('flags phone numbers inside Arabic or Hebrew text', () => {
    expect(unisolatedReason('اتصل بنا على +962791234567')).toBe('phone-in-rtl-text')
    expect(unisolatedReason('الرقم 079 123 4567 متاح')).toBe('phone-in-rtl-text')
  })

  it('accepts text that displays correctly', () => {
    for (const t of ['2026', '1,250.50', '10:30', '(ynet)', '"Hello"', 'Next.js', 'مرحبا بكم', 'السعر 120 دينار', '', 'a', '$120', '50%', 'info@example.com', 'iPhone 15', 'iPhone 15 Pro', 'Windows 11 Home', 'SAR 120', 'Version 1.2.3']) {
      expect(unisolatedReason(t), t).toBeNull()
    }
  })
})

describe('isDirectionalIconName', () => {
  it('recognizes directional icons', () => {
    for (const n of ['lucide lucide-chevron-right', 'arrow-left', 'ArrowRightIcon', 'icon-next', 'fa-angle-left', 'heroicon chevron-left', 'back']) {
      expect(isDirectionalIconName(n), n).toBe(true)
    }
  })

  it('ignores media and non-directional icons', () => {
    for (const n of ['play-forward', 'skip-forward', 'fast-forward', 'lucide-search', 'chevron-down', 'arrow-up', 'feedback', 'background', '']) {
      expect(isDirectionalIconName(n), n).toBe(false)
    }
  })
})

describe('rtlShare', () => {
  it('measures the share of RTL letters', () => {
    expect(rtlShare('مرحبا').share).toBe(1)
    expect(rtlShare('hello').share).toBe(0)
    expect(rtlShare('').share).toBe(0)
    expect(rtlShare('שלום hi').share).toBeCloseTo(4 / 6)
  })
})

describe('parseFontFamily', () => {
  it('splits and unquotes', () => {
    expect(parseFontFamily('"IBM Plex Sans Arabic", Inter, sans-serif')).toEqual(['ibm plex sans arabic', 'inter', 'sans-serif'])
  })
})

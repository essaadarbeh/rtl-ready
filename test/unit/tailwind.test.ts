import { describe, expect, it } from 'vitest'
import { isSpaceX, suggestLogicalClasses } from '../../src/shared/tailwind.js'

const convert = (cls: string) => suggestLogicalClasses([cls])[0]?.to ?? null

describe('suggestLogicalClasses', () => {
  it('converts margins, padding and insets', () => {
    expect(convert('ml-4')).toBe('ms-4')
    expect(convert('mr-auto')).toBe('me-auto')
    expect(convert('-ml-2')).toBe('-ms-2')
    expect(convert('pl-[13px]')).toBe('ps-[13px]')
    expect(convert('pr-0.5')).toBe('pe-0.5')
    expect(convert('left-0')).toBe('start-0')
    expect(convert('-right-4')).toBe('-end-4')
    expect(convert('left-1/2')).toBe('start-1/2')
  })

  it('converts borders, radius, text-align, float and scroll', () => {
    expect(convert('border-l')).toBe('border-s')
    expect(convert('border-r-2')).toBe('border-e-2')
    expect(convert('rounded-l-lg')).toBe('rounded-s-lg')
    expect(convert('rounded-tr-xl')).toBe('rounded-se-xl')
    expect(convert('rounded-bl')).toBe('rounded-es')
    expect(convert('text-left')).toBe('text-start')
    expect(convert('float-right')).toBe('float-end')
    expect(convert('scroll-ml-4')).toBe('scroll-ms-4')
  })

  it('keeps variants and important markers', () => {
    expect(convert('md:hover:ml-4')).toBe('md:hover:ms-4')
    expect(convert('!pl-2')).toBe('!ps-2')
    expect(convert('pl-2!')).toBe('ps-2!')
    expect(convert('[&>svg]:mr-2')).toBe('[&>svg]:me-2')
  })

  it('does not touch look-alike utilities', () => {
    for (const cls of ['rounded-lg', 'border-lime-500', 'prose', 'leading-7', 'mx-auto', 'px-4', 'inset-x-0', 'text-lg', 'mt-4', 'plain']) {
      expect(convert(cls), cls).toBeNull()
    }
  })

  it('leaves classes behind rtl: or ltr: alone', () => {
    expect(suggestLogicalClasses(['rtl:ml-4', 'ltr:text-left', 'md:rtl:pr-2'])).toEqual([])
  })

  it('reports each class once', () => {
    expect(suggestLogicalClasses(['ml-4', 'ml-4', 'p-2'])).toEqual([{ from: 'ml-4', to: 'ms-4' }])
  })
})

describe('isSpaceX', () => {
  it('detects space-x utilities', () => {
    expect(isSpaceX('space-x-4')).toBe(true)
    expect(isSpaceX('md:space-x-2')).toBe(true)
    expect(isSpaceX('space-y-4')).toBe(false)
  })
})

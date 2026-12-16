import { describe, expect, it } from 'vitest'
import { parseAmount, toInputValue } from './format'

describe('parseAmount', () => {
  it.each([
    ['10,5', 10.5],
    ['10.5', 10.5],
    ['1500', 1500],
    ['1.500', 1500],
    ['1.500,75', 1500.75],
    ['1,500.75', 1500.75],
    ['12.345.678', 12345678],
    ['12,345,678', 12345678],
    ['6700.125', 6700.125],
    ['0.125', 0.125],
    ['0,5', 0.5],
    [' 2 500 ', 2500],
    ['₺1.250', 1250],
    ['1250 TL', 1250],
  ])('"%s" → %d', (input, expected) => {
    expect(parseAmount(input)).toBe(expected)
  })

  it.each(['', 'abc', '10,5,3a', '1.2.3,4,5', ',', '.'])('"%s" geçersizdir (NaN)', (input) => {
    expect(parseAmount(input)).toBeNaN()
  })
})

describe('toInputValue', () => {
  it('ondalık noktayı virgüle çevirir ve parseAmount ile geri okunur', () => {
    for (const n of [47.7, 6700.125, 43500, 0.5]) {
      expect(parseAmount(toInputValue(n))).toBe(n)
    }
  })
})

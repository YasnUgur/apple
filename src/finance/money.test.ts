import { describe, expect, it } from 'vitest'
import {
  add,
  allocate,
  compare,
  formatMoney,
  fromDecimal,
  isZero,
  money,
  multiply,
  negate,
  roundHalfAwayFromZero,
  subtract,
  sum,
  toDecimal,
  zero,
} from './money'

describe('money', () => {
  it('0,1 + 0,2 tam olarak 0,3 eder', () => {
    expect(add(fromDecimal(0.1, 'TRY'), fromDecimal(0.2, 'TRY'))).toEqual(money(30, 'TRY'))
  })

  it('ondalıkları kuruşa doğru yuvarlar', () => {
    expect(fromDecimal(1.005, 'TRY').minor).toBe(101)
    expect(fromDecimal(1250.5, 'TRY').minor).toBe(125050)
    expect(fromDecimal(-2.345, 'TRY').minor).toBe(-235)
    expect(fromDecimal(1500, 'JPY').minor).toBe(1500)
  })

  it('yarımı sıfırdan uzağa yuvarlar', () => {
    expect([2.5, -2.5, 2.4, -0.5].map(roundHalfAwayFromZero)).toEqual([3, -3, 2, -1])
  })

  it('toDecimal ve fromDecimal birbirinin tersidir', () => {
    expect(toDecimal(fromDecimal(6700.12, 'TRY'))).toBe(6700.12)
  })

  it('çıkarma, eksi, toplam ve karşılaştırma', () => {
    const a = money(1000, 'TRY')
    const b = money(250, 'TRY')
    expect(subtract(a, b).minor).toBe(750)
    expect(negate(b).minor).toBe(-250)
    expect(sum([a, b, b], 'TRY').minor).toBe(1500)
    expect(sum([], 'USD')).toEqual(zero('USD'))
    expect([compare(a, b), compare(b, a), compare(a, a)]).toEqual([1, -1, 0])
    expect(isZero(subtract(a, a))).toBe(true)
    expect(Object.is(negate(zero('TRY')).minor, -0)).toBe(false)
  })

  it('çarpım sonucu kuruşa yuvarlanır: 2,5 gr × 6.700,10 TL', () => {
    expect(multiply(fromDecimal(6700.1, 'TRY'), 2.5).minor).toBe(1675025)
  })

  it('farklı para birimleri toplanamaz', () => {
    expect(() => add(money(1, 'TRY'), money(1, 'USD'))).toThrow('Para birimleri farklı')
  })

  it('geçersiz değerleri reddeder', () => {
    expect(() => money(1.5, 'TRY')).toThrow(RangeError)
    expect(() => fromDecimal(Number.NaN, 'TRY')).toThrow(RangeError)
    expect(() => multiply(money(1, 'TRY'), Infinity)).toThrow(RangeError)
    expect(() => allocate(money(100, 'TRY'), 0)).toThrow(RangeError)
  })

  it('bölüştürmede kuruş kaybolmaz', () => {
    expect(allocate(money(10000, 'TRY'), 3).map((m) => m.minor)).toEqual([3334, 3333, 3333])
    expect(allocate(money(-100, 'TRY'), 3).map((m) => m.minor)).toEqual([-34, -33, -33])
    const parts = allocate(money(123457, 'TRY'), 7)
    expect(sum(parts, 'TRY').minor).toBe(123457)
  })

  it('Türkçe biçimlendirir', () => {
    expect(formatMoney(money(125050, 'TRY'))).toBe('₺1.250,50')
  })
})

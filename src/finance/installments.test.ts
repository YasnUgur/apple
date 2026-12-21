import { describe, expect, it } from 'vitest'
import { addMonths, installmentSchedule } from './installments'

describe('taksitler', () => {
  it('ay ekler, yıl geçişini doğru yapar', () => {
    expect(addMonths('2026-11', 1)).toBe('2026-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', 23)).toBe('2027-12')
  })

  it('6 taksiti 6 aya kuruş kaybı olmadan dağıtır', () => {
    const plan = installmentSchedule(100_000, 'TRY', 6, '2026-12')
    expect(plan.map((p) => p.month)).toEqual([
      '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05',
    ])
    expect(plan.map((p) => p.amount)).toEqual([16_667, 16_667, 16_667, 16_667, 16_666, 16_666])
    expect(plan.reduce((s, p) => s + p.amount, 0)).toBe(100_000)
    expect(plan[0].index).toBe(1)
  })

  it('geçersiz ayı reddeder', () => {
    expect(() => installmentSchedule(100, 'TRY', 2, '2026-1')).toThrow(RangeError)
  })
})

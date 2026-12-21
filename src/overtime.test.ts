import { describe, expect, it } from 'vitest'
import { hourlyRateFromSalary, overtimeAmount, overtimeSummary, pendingOvertime } from './calc'
import { normalizeData } from './storage'
import type { OvertimeEntry } from './types'

const ot = (p: Partial<OvertimeEntry>): OvertimeEntry => ({
  id: Math.random().toString(36),
  date: '2026-12-10',
  month: '2026-12',
  hours: 2,
  rateName: 'Fazla mesai',
  multiplier: 1.5,
  hourlyRate: 200,
  note: '',
  paid: false,
  ...p,
})

describe('fazla mesai hesabı', () => {
  it('tutar = saat × saat ücreti × çarpan', () => {
    expect(overtimeAmount(ot({ hours: 2, hourlyRate: 200, multiplier: 1.5 }))).toBe(600)
    expect(overtimeAmount(ot({ hours: 2.5, hourlyRate: 222.22, multiplier: 1.75 }))).toBe(972.21)
  })

  it('kuruşa doğru yuvarlar, kayan nokta hatası yok', () => {
    expect(overtimeAmount(ot({ hours: 0.1, hourlyRate: 0.1, multiplier: 30 }))).toBe(0.3)
    const many = Array.from({ length: 10 }, () => ot({ hours: 0.1, hourlyRate: 1, multiplier: 1 }))
    expect(overtimeSummary(many, '2026-12')).toMatchObject({ hours: 1, amount: 1 })
  })

  it('maaştan saat ücreti: 45.000 ÷ 225 = 200', () => {
    expect(hourlyRateFromSalary(45000, 225)).toBe(200)
    expect(hourlyRateFromSalary(0, 225)).toBe(0)
    expect(hourlyRateFromSalary(45000, 0)).toBe(0)
  })

  it('ay özeti ödenen ve bekleyeni ayırır, başka ayı katmaz', () => {
    const entries = [
      ot({ hours: 2 }),
      ot({ hours: 4, multiplier: 1.75, paid: true }),
      ot({ date: '2026-11-03', month: '2026-11', hours: 3 }),
    ]
    expect(overtimeSummary(entries, '2026-12')).toEqual({ hours: 6, amount: 2000, paid: 1400, unpaid: 600 })
    expect(pendingOvertime(entries)).toBe(600 + 900)
  })

  it('ayar değişse de kayıt kendi saat ücreti ve çarpanıyla hesaplanır', () => {
    const e = ot({ hourlyRate: 100, multiplier: 2 })
    expect(overtimeAmount(e)).toBe(400)
  })
})

describe('fazla mesai verisi uyumluluğu', () => {
  it('mesai alanı olmayan eski veride boş liste ve varsayılan çarpanlar gelir', () => {
    const data = normalizeData({ entries: [], assets: [] })
    expect(data.overtime).toEqual([])
    expect(data.overtimeSettings.hourlyRate).toBe(0)
    expect(data.overtimeSettings.monthlyHours).toBe(225)
    expect(data.overtimeSettings.rates.map((r) => r.multiplier)).toEqual([1.5, 1.75, 2])
  })

  it('bozuk mesai kayıtlarını atar, ayı tarihten türetir', () => {
    const data = normalizeData({
      overtime: [
        { id: 'a', date: '2026-12-05', hours: '3', multiplier: 1.5, hourlyRate: 200, paid: 1 },
        { id: 'b', date: '05.12.2026', hours: 3 },
        { id: 'c', date: '2026-12-06', hours: -1 },
        null,
      ],
    })
    expect(data.overtime).toHaveLength(1)
    expect(data.overtime[0]).toMatchObject({ id: 'a', month: '2026-12', hours: 3, paid: true, note: '' })
  })

  it('geçersiz çarpanları temizler, hiç tür kalmazsa varsayılana döner', () => {
    expect(
      normalizeData({ overtimeSettings: { hourlyRate: 250, rates: [{ id: 'x', name: 'Gece', multiplier: 1.25 }, { multiplier: 0 }] } })
        .overtimeSettings,
    ).toEqual({ hourlyRate: 250, monthlyHours: 225, rates: [{ id: 'x', name: 'Gece', multiplier: 1.25 }] })
    expect(normalizeData({ overtimeSettings: { rates: [] } }).overtimeSettings.rates).toHaveLength(3)
  })
})

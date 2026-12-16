import { describe, expect, it } from 'vitest'
import { mergeMarket, parseTruncgil } from './marketApi'
import type { MarketRates } from './types'

const current: MarketRates = {
  altinGram: 6000,
  ceyrek: 10000,
  yarim: 20000,
  tam: 40000,
  usd: 40,
  eur: 45,
  updatedAt: '2026-12-01T00:00:00.000Z',
}

describe('parseTruncgil', () => {
  it('satış fiyatını, yoksa alış fiyatını alır', () => {
    const q = parseTruncgil({
      USD: { Buying: 42.1, Selling: 42.3 },
      EUR: { Buying: 48.5 },
      Update_Date: '2026-12-16 10:30:00',
    })
    expect(q.prices).toEqual({ usd: 42.3, eur: 48.5 })
  })

  it('eksik, sıfır ve geçersiz fiyatları atlar', () => {
    const q = parseTruncgil({
      GRA: { Selling: 0, Buying: 0 },
      CEYREKALTIN: { Selling: 'abc' },
      YARIMALTIN: {},
      TAMALTIN: { Selling: '43.500,25' },
    })
    expect(q.prices).toEqual({ tam: 43500.25 })
  })

  it('tarih okunamazsa şimdiki zamanı kullanır', () => {
    const now = new Date('2026-12-16T08:00:00.000Z')
    expect(parseTruncgil({ Update_Date: 'bozuk' }, now).updatedAt).toBe(now.toISOString())
  })
})

describe('mergeMarket', () => {
  it('eksik fiyatlarda önceki değeri korur, hiçbir fiyatı 0 yapmaz', () => {
    const { market, missing } = mergeMarket(current, {
      prices: { usd: 42, altinGram: 6100 },
      updatedAt: '2026-12-16T07:30:00.000Z',
    })
    expect(market).toEqual({
      ...current,
      usd: 42,
      altinGram: 6100,
      updatedAt: '2026-12-16T07:30:00.000Z',
    })
    expect(missing).toEqual(['ceyrek', 'yarim', 'tam', 'eur'])
  })

  it('hiç fiyat gelmezse mevcut veriyi ve tarihini değiştirmez', () => {
    const { market } = mergeMarket(current, { prices: {}, updatedAt: '2026-12-16T07:30:00.000Z' })
    expect(market).toBe(current)
  })
})

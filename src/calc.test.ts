import { describe, expect, it } from 'vitest'
import {
  netWorth,
  pctChange,
  savings,
  sumExpense,
  totalAssets,
  totalDebts,
  upcomingPayments,
} from './calc'
import type { Asset, Debt, FinanceEntry, MarketRates } from './types'

const market: MarketRates = {
  altinGram: 6000,
  ceyrek: 10000,
  yarim: 20000,
  tam: 40000,
  usd: 40,
  eur: 45,
  updatedAt: '2026-12-01T00:00:00.000Z',
}

const asset = (type: Asset['type'], amount: number): Asset => ({ id: type, type, name: type, amount })
const debt = (amount: number, dueDate?: string): Debt => ({
  id: `d${amount}`,
  type: 'kredi_karti',
  name: 'Kart',
  amount,
  ...(dueDate ? { dueDate } : {}),
})
const entry = (kind: FinanceEntry['kind'], amount: number, month = '2026-12'): FinanceEntry => ({
  id: `${kind}${amount}`,
  month,
  date: `${month}-10`,
  kind,
  category: 'x',
  amount,
  note: '',
  createdAt: '2026-12-10T00:00:00.000Z',
})

describe('net varlık', () => {
  const assets = [asset('banka', 50_000), asset('ceyrek', 2), asset('usd', 100)]

  it('varlıkları piyasa fiyatıyla değerler', () => {
    expect(totalAssets(assets, market)).toBe(50_000 + 20_000 + 4_000)
  })

  it('borçları varlıklardan düşer', () => {
    const debts = [debt(20_000), debt(4_000)]
    expect(totalDebts(debts)).toBe(24_000)
    expect(netWorth(assets, debts, market)).toBe(74_000 - 24_000)
  })

  it('borç yokken toplam varlığa eşittir', () => {
    expect(netWorth(assets, [], market)).toBe(74_000)
  })

  it('borç varlıktan büyükse negatif olur', () => {
    expect(netWorth([asset('nakit', 1_000)], [debt(5_000)], market)).toBe(-4_000)
  })
})

describe('kredi kartı', () => {
  it('kart borcu ödemesi gider değildir: borcu güncellemek gideri değiştirmez', () => {
    // Kartla 20.000 TL harcama gider olarak bir kez girilir.
    const entries = [entry('income', 50_000), entry('expense', 20_000)]
    expect(sumExpense(entries, '2026-12')).toBe(20_000)
    // Ekstre ödemesi gider kaydı değil, borç tutarının güncellenmesidir.
    const before = netWorth([asset('banka', 50_000)], [debt(20_000)], market)
    const after = netWorth([asset('banka', 30_000)], [debt(0)], market)
    expect(after).toBe(before)
    expect(sumExpense(entries, '2026-12')).toBe(20_000)
  })
})

describe('tasarruf ve değişim', () => {
  it('tasarruf = gelir − gider − yatırım', () => {
    const entries = [entry('income', 50_000), entry('expense', 20_000), entry('investment', 5_000)]
    expect(savings(entries, '2026-12')).toBe(25_000)
  })

  it('önceki dönem 0 ise karşılaştırma yapılmaz', () => {
    expect(pctChange(0, 0)).toBeNull()
    expect(pctChange(500, 0)).toBeNull()
  })

  it('yüzde değişimi negatif önceki değerde de doğru yönde hesaplar', () => {
    expect(pctChange(150, 100)).toBe(50)
    expect(pctChange(-200, -100)).toBe(-100)
  })
})

describe('yaklaşan ödemeler', () => {
  it('bugün ve sonrasını en yakından sıralar, ödenmiş ve tarihsizleri atlar', () => {
    const debts = [
      debt(100, '2026-12-20'),
      debt(200, '2026-12-14'),
      debt(300, '2026-12-16'),
      debt(400),
      { ...debt(0, '2026-12-17'), id: 'paid' },
    ]
    expect(upcomingPayments(debts, '2026-12-16').map((d) => d.dueDate)).toEqual([
      '2026-12-16',
      '2026-12-20',
    ])
  })
})

import { describe, expect, it } from 'vitest'
import { applyEntry, cardDebts, payDebt, revertEntry, type Holdings } from './entryEffects'
import type { FinanceEntry } from './types'

const base = (over: Partial<FinanceEntry>): FinanceEntry => ({
  id: 'e',
  month: '2027-01',
  date: '2027-01-05',
  kind: 'expense',
  category: 'Market',
  amount: 100,
  note: '',
  createdAt: '2027-01-05T10:00:00.000Z',
  ...over,
})
const empty: Holdings = { assets: [], debts: [] }
const ids = () => {
  let n = 0
  return () => `id${++n}`
}

describe('altın alımı', () => {
  const buy = (qty: number) =>
    base({ kind: 'investment', category: 'Çeyrek altın', amount: qty * 10_900, goldType: 'ceyrek', quantity: qty, unitPrice: 10_900 })

  it('yoksa altın varlığı oluşturur, varsa miktarını artırır', () => {
    const newId = ids()
    const h1 = applyEntry(empty, buy(2), newId)
    expect(h1.assets).toEqual([{ id: 'id1', type: 'ceyrek', name: 'Çeyrek altın', amount: 2 }])
    const h2 = applyEntry(h1, buy(1), newId)
    expect(h2.assets).toEqual([{ id: 'id1', type: 'ceyrek', name: 'Çeyrek altın', amount: 3 }])
  })

  it('silinince miktarı geri alır; sıfırlanan varlık listeden kalkar', () => {
    const h = applyEntry(applyEntry(empty, buy(2), ids()), buy(1), ids())
    expect(revertEntry(h, buy(1)).assets[0].amount).toBe(2)
    expect(revertEntry(revertEntry(h, buy(1)), buy(2)).assets).toEqual([])
  })

  it('gram miktarlarında kayan nokta hatası biriktirmez (0,1 + 0,2 = 0,3)', () => {
    const gram = (q: number) => base({ kind: 'investment', goldType: 'altin', quantity: q, amount: q * 6700 })
    const h = applyEntry(applyEntry(empty, gram(0.1), ids()), gram(0.2), ids())
    expect(h.assets[0].amount).toBe(0.3)
  })

  it('gider değildir ve borçlara dokunmaz', () => {
    const h = applyEntry({ assets: [], debts: [{ id: 'k', type: 'kredi_karti', name: 'Kart', amount: 5 }] }, buy(1), ids())
    expect(h.debts[0].amount).toBe(5)
  })
})

describe('kartla harcama', () => {
  const card = { id: 'k', type: 'kredi_karti' as const, name: 'Bonus', amount: 1000 }
  const withCard: Holdings = { assets: [], debts: [card] }

  it('seçilen kartın borcunu harcama kadar artırır', () => {
    const h = applyEntry(withCard, base({ amount: 250.1, debtId: 'k' }), ids())
    expect(h.debts[0].amount).toBe(1250.1)
  })

  it('silinince borcu geri düşer, sıfırın altına inmez', () => {
    const e = base({ amount: 250, debtId: 'k' })
    expect(revertEntry(applyEntry(withCard, e, ids()), e).debts[0].amount).toBe(1000)
    expect(revertEntry({ assets: [], debts: [{ ...card, amount: 100 }] }, e).debts[0].amount).toBe(0)
  })

  it('kart seçilmemiş harcama ve gelir borcu değiştirmez', () => {
    expect(applyEntry(withCard, base({}), ids())).toBe(withCard)
    expect(applyEntry(withCard, base({ kind: 'income', debtId: 'k' }), ids())).toBe(withCard)
  })

  it('silinmiş bir karta bağlı kayıt hata vermez', () => {
    expect(applyEntry(withCard, base({ debtId: 'yok' }), ids()).debts).toEqual([card])
  })
})

describe('borç ödemesi', () => {
  const debts = [
    { id: 'k', type: 'kredi_karti' as const, name: 'Bonus', amount: 1000 },
    { id: 'c', type: 'kredi' as const, name: 'Konut', amount: 5000 },
  ]

  it('yalnızca seçilen borcu azaltır', () => {
    expect(payDebt(debts, 'k', 400.55).map((d) => d.amount)).toEqual([599.45, 5000])
  })

  it('fazla ödeme borcu sıfırlar, eksiye düşürmez; geçersiz tutarı yok sayar', () => {
    expect(payDebt(debts, 'k', 2000)[0].amount).toBe(0)
    expect(payDebt(debts, 'k', 0)).toBe(debts)
    expect(payDebt(debts, 'k', Number.NaN)).toBe(debts)
  })

  it('kart listesi yalnızca kredi kartlarını içerir', () => {
    expect(cardDebts(debts).map((d) => d.id)).toEqual(['k'])
  })
})

describe('döviz alımı', () => {
  const usd = (q: number) =>
    base({ kind: 'investment', category: 'Döviz', currency: 'usd', quantity: q, unitPrice: 47.7, amount: q * 47.7 })

  it('dolar varlığını oluşturur ve artırır; silinince geri alır', () => {
    const newId = ids()
    const h = applyEntry(applyEntry(empty, usd(100), newId), usd(50.5), newId)
    expect(h.assets).toEqual([{ id: 'id1', type: 'usd', name: 'Dolar', amount: 150.5 }])
    expect(revertEntry(h, usd(150.5)).assets).toEqual([])
  })

  it('euro ve dolar ayrı varlıklardır', () => {
    const eur = base({ kind: 'investment', currency: 'eur', quantity: 10, unitPrice: 55, amount: 550 })
    const h = applyEntry(applyEntry(empty, usd(1), ids()), eur, ids())
    expect(h.assets.map((a) => [a.type, a.amount])).toEqual([['usd', 1], ['eur', 10]])
  })

  it('miktarı olmayan eski döviz kaydı varlığa dokunmaz', () => {
    const old = base({ kind: 'investment', category: 'Döviz', amount: 1000 })
    expect(applyEntry(empty, old, ids())).toBe(empty)
  })
})

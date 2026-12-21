/**
 * Brief'in 5. bölümündeki finansal hesaplama kuralları.
 * Bu testlerden biri kırmızıya dönerse bir kural ihlal ediliyor demektir.
 */
import { describe, expect, it } from 'vitest'
import { accountBalances, monthlySummary, netWorth, validateLedger } from './ledger'
import { id, ledger, tl, TRY } from './fixtures.test-utils'
import type { PriceQuote, Transaction } from './types'

const salary: Transaction = {
  id: 'salary', kind: 'income', date: '2026-12-01', amount: tl(50_000), currency: TRY, toAccountId: 'bank',
}

describe('Kural 1: varlık alımı tüketim gideri değildir', () => {
  const buy: Transaction = {
    id: id(), kind: 'asset_buy', date: '2026-12-05', amount: tl(21_800), currency: TRY,
    fromAccountId: 'bank', instrumentId: 'ceyrek', quantity: 2,
  }
  const prices: PriceQuote[] = [{ instrumentId: 'ceyrek', date: '2026-12-05', price: tl(10_900) }]
  const l = ledger([salary, buy], prices)

  it('gider toplamına girmez ve birikimi azaltmaz', () => {
    const s = monthlySummary(l, '2026-12')
    expect(s.expense).toBe(0)
    expect(s.savings).toBe(tl(50_000))
    expect(s.invested).toBe(tl(21_800))
  })

  it('alış fiyatıyla değerlendiğinde net varlığı değiştirmez', () => {
    expect(netWorth(l, '2026-12-05').net).toBe(tl(50_000))
  })
})

describe('Kural 2 ve 3: kartla harcama giderdir, kart ödemesi ikinci kez gider olmaz', () => {
  const spend: Transaction = {
    id: id(), kind: 'expense', date: '2026-12-10', amount: tl(20_000), currency: TRY, fromAccountId: 'card',
  }
  const pay: Transaction = {
    id: id(), kind: 'card_payment', date: '2026-12-20', amount: tl(20_000), currency: TRY,
    fromAccountId: 'bank', toAccountId: 'card',
  }
  const l = ledger([salary, spend, pay])

  it('harcama bir kez gider sayılır: 20.000 TL (40.000 değil)', () => {
    expect(monthlySummary(l, '2026-12').expense).toBe(tl(20_000))
  })

  it('harcama kart borcunu artırır, ödeme kapatır', () => {
    expect(accountBalances(l, '2026-12-10').get('card')).toBe(-tl(20_000))
    expect(accountBalances(l, '2026-12-20').get('card')).toBe(0)
  })

  it('ödeme net varlığı değiştirmez; düşüş harcama anında olur', () => {
    expect(netWorth(l, '2026-12-09').net).toBe(tl(50_000))
    expect(netWorth(l, '2026-12-10').net).toBe(tl(30_000))
    expect(netWorth(l, '2026-12-20').net).toBe(tl(30_000))
  })
})

describe('Kural 4: varlık, borç ve net varlık ayrı hesaplanır', () => {
  const l = ledger([
    salary,
    { id: id(), kind: 'expense', date: '2026-12-11', amount: tl(5_000), currency: TRY, fromAccountId: 'card' },
    { id: id(), kind: 'adjustment', date: '2026-12-01', amount: tl(100_000), currency: TRY, accountId: 'loan', direction: 'decrease' },
  ])

  it('varlıklar ve borçlar ayrı toplanır, net = fark', () => {
    const n = netWorth(l, '2026-12-31')
    expect(n.assets).toBe(tl(50_000))
    expect(n.liabilities).toBe(tl(105_000))
    expect(n.net).toBe(-tl(55_000))
  })
})

describe('Kural 5: gerçekleşmiş kâr ile gerçekleşmemiş değer artışı ayrıdır', () => {
  const l = ledger(
    [
      salary,
      { id: 'b1', kind: 'asset_buy', date: '2026-12-02', amount: tl(6_000), currency: TRY, fromAccountId: 'bank', instrumentId: 'gram', quantity: 1 },
      { id: 'b2', kind: 'asset_buy', date: '2026-12-03', amount: tl(13_000), currency: TRY, fromAccountId: 'bank', instrumentId: 'gram', quantity: 2 },
      { id: 's1', kind: 'asset_sell', date: '2026-12-15', amount: tl(7_000), currency: TRY, toAccountId: 'bank', instrumentId: 'gram', quantity: 1 },
    ],
    [{ instrumentId: 'gram', date: '2026-12-15', price: tl(7_000) }],
  )

  it('satılan lot (FIFO, 6.000 TL maliyet) gerçekleşmiş kâr: 1.000 TL', () => {
    expect(netWorth(l, '2026-12-31').realizedGain).toBe(tl(1_000))
  })

  it('kalan 2 gram gerçekleşmemiş kâr: 2 × 7.000 − 13.000 = 1.000 TL', () => {
    const [h] = netWorth(l, '2026-12-31').holdings
    expect(h).toMatchObject({ quantity: 2, cost: tl(13_000), value: tl(14_000), unrealizedGain: tl(1_000) })
  })

  it('satış geliri gelir değildir, birikimi değiştirmez', () => {
    const s = monthlySummary(l, '2026-12')
    expect(s.income).toBe(tl(50_000))
    expect(s.divested).toBe(tl(7_000))
  })
})

describe('Kural 6: kur ve fiyat değişimleri portföy değerine doğru yansır', () => {
  const l = ledger(
    [
      { id: id(), kind: 'income', date: '2026-11-01', amount: 100_000, currency: 'USD', toAccountId: 'usd' },
      { id: id(), kind: 'asset_buy', date: '2026-11-01', amount: tl(10_000), currency: TRY, fromAccountId: 'cash', instrumentId: 'ceyrek', quantity: 1 },
    ],
    [
      { instrumentId: 'usdfx', date: '2026-11-01', price: tl(40) },
      { instrumentId: 'usdfx', date: '2026-12-01', price: tl(42.5) },
      { instrumentId: 'ceyrek', date: '2026-11-01', price: tl(10_000) },
      { instrumentId: 'ceyrek', date: '2026-12-01', price: tl(11_000) },
    ],
  )

  it('her tarih kendi kuru ve fiyatıyla değerlenir', () => {
    // 1.000 USD × 40 = 40.000; 1 çeyrek = 10.000; nakit −10.000
    expect(netWorth(l, '2026-11-15')).toMatchObject({ assets: tl(50_000), liabilities: tl(10_000), net: tl(40_000) })
    // 1.000 USD × 42,5 = 42.500; çeyrek 11.000
    expect(netWorth(l, '2026-12-15').net).toBe(tl(43_500))
  })

  it('gelecekteki fiyat geçmiş tarihe uygulanmaz', () => {
    expect(netWorth(l, '2026-11-30').holdings[0].value).toBe(tl(10_000))
  })

  it('döviz geliri, işlem günündeki kurla ana para birimine çevrilir', () => {
    expect(monthlySummary(l, '2026-11').income).toBe(tl(40_000))
  })
})

describe('Kural 7: aynı finansal hareket iki kez sayılmaz', () => {
  it('aynı işlem kimliği iki kez kaydedilmişse doğrulama hata verir', () => {
    const issues = validateLedger(ledger([salary, { ...salary }]))
    expect(issues).toContainEqual({ txId: 'salary', message: 'Aynı işlem iki kez kayıtlı' })
  })

  it('kendi hesapları arası aktarım gelir veya gider üretmez, net varlığı değiştirmez', () => {
    const l = ledger([
      salary,
      { id: id(), kind: 'transfer', date: '2026-12-02', amount: tl(5_000), currency: TRY, fromAccountId: 'bank', toAccountId: 'cash' },
    ])
    const s = monthlySummary(l, '2026-12')
    expect([s.income, s.expense]).toEqual([tl(50_000), 0])
    expect(netWorth(l, '2026-12-31').net).toBe(tl(50_000))
  })
})

import { describe, expect, it } from 'vitest'
import {
  accountBalances,
  isLiabilityAccount,
  monthlySummary,
  netWorth,
  transactionsByDate,
  validateLedger,
} from './ledger'
import { accounts, instruments, ledger, TRY, tl } from './fixtures.test-utils'
import type { Ledger, Transaction } from './types'

const income = (id: string, date: string, amount: number, toAccountId = 'bank', currency = TRY): Transaction => ({
  id, kind: 'income', date, amount, currency, toAccountId,
})
const expense = (id: string, date: string, amount: number, fromAccountId = 'bank'): Transaction => ({
  id, kind: 'expense', date, amount, currency: TRY, fromAccountId,
})

describe('validateLedger', () => {
  it('temiz defterde sorun bulmaz', () => {
    expect(validateLedger(ledger([income('a', '2026-01-01', 100), expense('b', '2026-01-02', 50, 'card')]))).toEqual([])
  })

  it('tutarsız kayıtları raporlar', () => {
    const bad: Transaction[] = [
      income('dup', '2026-01-01', 100),
      income('dup', '2026-01-01', 100),
      income('neg', '2026-01-01', -5),
      income('frac', '2026-01-01', 1.5),
      income('date', '2026/01/01', 100),
      income('acct', '2026-01-01', 100, 'yok'),
      income('cur', '2026-01-01', 100, 'usd'),
      { id: 'same', kind: 'transfer', date: '2026-01-01', amount: 1, currency: TRY, fromAccountId: 'bank', toAccountId: 'bank' },
      { id: 'pay', kind: 'card_payment', date: '2026-01-01', amount: 1, currency: TRY, fromAccountId: 'bank', toAccountId: 'cash' },
      { id: 'inst', kind: 'asset_buy', date: '2026-01-01', amount: 1, currency: TRY, fromAccountId: 'bank', instrumentId: 'yok', quantity: 1 },
      { id: 'qty', kind: 'asset_buy', date: '2026-01-01', amount: 1, currency: TRY, fromAccountId: 'bank', instrumentId: 'gram', quantity: 0 },
      { id: 'pcur', kind: 'asset_buy', date: '2026-01-01', amount: 1, currency: 'USD', fromAccountId: 'usd', instrumentId: 'gram', quantity: 1 },
      { id: 'over', kind: 'asset_sell', date: '2026-01-05', amount: 1, currency: TRY, toAccountId: 'bank', instrumentId: 'ceyrek', quantity: 1 },
    ]
    const byTx = (txId: string) => validateLedger(ledger(bad)).filter((i) => i.txId === txId).map((i) => i.message)
    expect(byTx('dup')).toContain('Aynı işlem iki kez kayıtlı')
    expect(byTx('neg')).toContain('Tutar pozitif tam sayı olmalı')
    expect(byTx('frac')).toContain('Tutar pozitif tam sayı olmalı')
    expect(byTx('date')).toContain('Tarih YYYY-AA-GG biçiminde olmalı')
    expect(byTx('acct')).toContain('Bilinmeyen hesap: yok')
    expect(byTx('cur')[0]).toMatch(/para birimi farklı/)
    expect(byTx('same')).toContain('Kaynak ve hedef hesap aynı olamaz')
    expect(byTx('pay')).toContain('Borç ödemesinin hedefi kredi kartı veya kredi hesabı olmalı')
    expect(byTx('inst')).toContain('Bilinmeyen enstrüman: yok')
    expect(byTx('qty')).toContain('Miktar pozitif olmalı')
    expect(byTx('pcur')).toContain('Alım/satım tutarı enstrümanın fiyat para biriminde olmalı')
    expect(byTx('over')[0]).toMatch(/Eldeki miktardan fazla/)
  })

  it('hesap tanımındaki hataları raporlar', () => {
    const l: Ledger = {
      ...ledger([]),
      accounts: [...accounts, { ...accounts[0] }, { ...accounts[1], id: 'x', openingBalance: 1.5 }],
    }
    expect(validateLedger(l).map((i) => i.message)).toEqual([
      'Aynı hesap kimliği iki kez var',
      'Açılış bakiyesi tam sayı olmalı',
    ])
  })
})

describe('accountBalances', () => {
  it('açılış bakiyesi ve tarih filtresiyle hesaplar', () => {
    const l: Ledger = { ...ledger([income('a', '2026-01-10', 500), income('b', '2026-02-10', 300),
      { id: 'c', kind: 'adjustment', date: '2026-01-11', amount: 20, currency: TRY, accountId: 'cash', direction: 'decrease' },
      { id: 'd', kind: 'adjustment', date: '2026-01-12', amount: 5, currency: TRY, accountId: 'cash', direction: 'increase' },
    ]), accounts: accounts.map((a) => (a.id === 'bank' ? { ...a, openingBalance: 1000 } : a)) }
    expect(accountBalances(l, '2026-01-31').get('bank')).toBe(1500)
    expect(accountBalances(l).get('bank')).toBe(1800)
    expect(accountBalances(l).get('cash')).toBe(-15)
  })

  it('bilinmeyen hesaba giden etkiyi yok sayar', () => {
    expect([...accountBalances(ledger([income('a', '2026-01-01', 5, 'yok')])).keys()]).not.toContain('yok')
  })
})

describe('monthlySummary', () => {
  it('dövizli geliri o günün kuruyla çevirir, kur yoksa ayrı listeler', () => {
    const prices = [{ instrumentId: 'usdfx', date: '2026-03-01', price: tl(40) }]
    const s = monthlySummary(
      ledger([
        income('a', '2026-03-05', 10_000, 'usd', 'USD'),
        income('b', '2026-02-05', 10_000, 'usd', 'USD'),
        expense('c', '2026-03-06', tl(1000)),
        { id: 'd', kind: 'transfer', date: '2026-03-07', amount: tl(50), currency: TRY, fromAccountId: 'bank', toAccountId: 'cash' },
        { id: 'e', kind: 'asset_sell', date: '2026-03-08', amount: tl(700), currency: TRY, toAccountId: 'bank', instrumentId: 'gram', quantity: 0.1 },
      ], prices),
      '2026-03',
    )
    expect(s).toMatchObject({ income: tl(4000), expense: tl(1000), savings: tl(3000), savingsRate: 0.75, divested: tl(700) })
    expect(monthlySummary(ledger([income('b', '2026-02-05', 100, 'usd', 'USD')], prices), '2026-02').unconverted).toEqual(['b'])
  })

  it('gelir yoksa birikim oranı null', () => {
    expect(monthlySummary(ledger([expense('a', '2026-03-01', 100)]), '2026-03')).toMatchObject({ savings: -100, savingsRate: null })
  })
})

describe('netWorth', () => {
  it('fiyatı olmayan varlığı maliyetle değerler ve eksik olarak bildirir', () => {
    const nw = netWorth(
      ledger([
        income('a', '2026-01-01', tl(10_000)),
        { id: 'b', kind: 'asset_buy', date: '2026-01-02', amount: tl(3000), currency: TRY, fromAccountId: 'bank', instrumentId: 'ceyrek', quantity: 1 },
      ]),
      '2026-01-31',
    )
    expect(nw).toMatchObject({ assets: tl(10_000), liabilities: 0, net: tl(10_000), missing: ['fiyat:ceyrek'] })
    expect(nw.holdings[0]).toMatchObject({ priced: false, unrealizedGain: 0 })
  })

  it('dövizli hesabın kuru yoksa onu toplama katmaz', () => {
    const nw = netWorth(ledger([income('a', '2026-01-01', 100, 'usd', 'USD')]), '2026-01-31')
    expect(nw).toMatchObject({ assets: 0, missing: ['kur:USD'] })
  })

  it('kuru bilinmeyen para birimindeki yatırımı ve kârı eksik bildirir', () => {
    const l: Ledger = {
      ...ledger([
        { id: 'b', kind: 'asset_buy', date: '2026-01-02', amount: 1000, currency: 'EUR', fromAccountId: 'eur', instrumentId: 'etf', quantity: 2 },
        { id: 's', kind: 'asset_sell', date: '2026-01-03', amount: 800, currency: 'EUR', toAccountId: 'eur', instrumentId: 'etf', quantity: 1 },
      ]),
      accounts: [{ id: 'eur', name: 'Euro', kind: 'investment', currency: 'EUR', openingBalance: 1000 }],
      instruments: [...instruments, { id: 'etf', code: 'ETF', name: 'ETF', assetClass: 'fund', unit: 'adet', priceCurrency: 'EUR' }],
    }
    const nw = netWorth(l, '2026-01-31')
    expect(nw.missing).toEqual(expect.arrayContaining(['kur:EUR', 'fiyat:etf']))
    expect(nw.holdings).toEqual([])
    expect(nw.realizedGain).toBe(0)
  })
})

describe('yardımcılar', () => {
  it('tarihe göre sıralar ve borç hesabını tanır', () => {
    expect(transactionsByDate(ledger([income('b', '2026-02-01', 1), income('a', '2026-01-01', 1)])).map((t) => t.id)).toEqual(['a', 'b'])
    expect(accounts.filter(isLiabilityAccount).map((a) => a.id)).toEqual(['card', 'loan'])
  })
})

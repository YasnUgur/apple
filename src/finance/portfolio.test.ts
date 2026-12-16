import { describe, expect, it } from 'vitest'
import { buildPortfolio, sortByDate } from './portfolio'
import { TRY, tl } from './fixtures.test-utils'
import type { Transaction } from './types'

const buy = (id: string, date: string, quantity: number, amount: number): Transaction => ({
  id, kind: 'asset_buy', date, amount, currency: TRY, fromAccountId: 'bank', instrumentId: 'gram', quantity,
})
const sell = (id: string, date: string, quantity: number, amount: number, currency = TRY): Transaction => ({
  id, kind: 'asset_sell', date, amount, currency, toAccountId: 'bank', instrumentId: 'gram', quantity,
})

describe('FIFO portföy', () => {
  it('satış önce en eski lottan düşer, kısmi lotun maliyeti orantılı kalır', () => {
    const p = buildPortfolio([
      buy('b1', '2026-01-01', 2, tl(10_000)),
      buy('b2', '2026-02-01', 3, tl(18_000)),
      sell('s1', '2026-03-01', 3, tl(21_000)),
    ])
    expect(p.realized).toEqual([
      expect.objectContaining({ sellTxId: 's1', quantity: 3, cost: tl(16_000), gain: tl(5_000) }),
    ])
    expect(p.positions.get('gram')).toMatchObject({ quantity: 2, cost: tl(12_000) })
    expect(p.issues).toEqual([])
  })

  it('tarih sırasına göre işler, giriş sırası farklı olsa bile', () => {
    const p = buildPortfolio([
      sell('s1', '2026-03-01', 1, tl(7_000)),
      buy('b1', '2026-01-01', 1, tl(5_000)),
    ])
    expect(p.realized[0].gain).toBe(tl(2_000))
    expect(p.positions.size).toBe(0)
  })

  it('kesirli miktarlarda kuruş kaybolmaz', () => {
    const p = buildPortfolio([
      buy('b1', '2026-01-01', 0.3, 1001),
      sell('s1', '2026-01-02', 0.1, 500),
      sell('s2', '2026-01-03', 0.1, 500),
      sell('s3', '2026-01-04', 0.1, 500),
    ])
    const totalCost = p.realized.reduce((s, r) => s + r.cost, 0)
    expect(totalCost).toBe(1001)
    expect(p.positions.size).toBe(0)
  })

  it('eldekinden fazla satışı sorun olarak raporlar', () => {
    const p = buildPortfolio([buy('b1', '2026-01-01', 1, tl(5_000)), sell('s1', '2026-01-02', 3, tl(18_000))])
    expect(p.issues).toEqual([{ txId: 's1', message: expect.stringContaining('Eldeki miktardan fazla') }])
    expect(p.realized[0]).toMatchObject({ quantity: 1, cost: tl(5_000) })
  })

  it('farklı para biriminde satışı raporlar', () => {
    const p = buildPortfolio([buy('b1', '2026-01-01', 1, 100), sell('s1', '2026-01-02', 1, 100, 'USD')])
    expect(p.issues[0].message).toBe('Satış ve alış para birimleri farklı')
  })

  it('asOf sonrasındaki işlemleri dikkate almaz', () => {
    const p = buildPortfolio([buy('b1', '2026-01-01', 1, 100), buy('b2', '2026-05-01', 1, 100)], '2026-02-01')
    expect(p.positions.get('gram')?.quantity).toBe(1)
  })

  it('sortByDate aynı gündeki işlemlerin sırasını korur', () => {
    const items = [{ date: '2026-02-01', n: 1 }, { date: '2026-01-01', n: 2 }, { date: '2026-02-01', n: 3 }]
    expect(sortByDate(items).map((x) => x.n)).toEqual([2, 1, 3])
  })
})

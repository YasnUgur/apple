import { describe, expect, it } from 'vitest'
import { createBackup, defaultData, normalizeData, parseBackup } from './storage'

describe('normalizeData', () => {
  it('borç alanı olmayan eski veriye boş borç listesi ekler', () => {
    const data = normalizeData({ entries: [], assets: [] })
    expect(data.debts).toEqual([])
  })

  it('borçları temizler: bilinmeyen tür → diğer, geçersiz tutar → 0, bozuk tarih atılır', () => {
    const data = normalizeData({
      debts: [
        { id: 'a', type: 'kredi_karti', name: 'Kart', amount: '1500', dueDate: '2026-12-20' },
        { id: 'b', type: 'uydurma', name: 'X', amount: 'abc', dueDate: '20/12/2026' },
      ],
    })
    expect(data.debts).toEqual([
      { id: 'a', type: 'kredi_karti', name: 'Kart', amount: 1500, dueDate: '2026-12-20' },
      { id: 'b', type: 'diger', name: 'X', amount: 0 },
    ])
  })

  it('eski aylık toplam modelini kayıtlara taşır', () => {
    const data = normalizeData({
      months: [
        {
          month: '2026-07',
          income: { maas: 40000, ek: 0, diger: 0 },
          expense: { krediKarti: 15000, nakit: 0, kira: 10000, faturalar: 0, diger: 0 },
          investment: { altin: 5000, doviz: 0, hisse: 0, fon: 0, diger: 0 },
        },
      ],
    })
    expect(data.entries.map((e) => [e.kind, e.category, e.amount, e.date])).toEqual([
      ['income', 'Maaş', 40000, '2026-07-01'],
      ['expense', 'Kredi kartı', 15000, '2026-07-01'],
      ['expense', 'Kira', 10000, '2026-07-01'],
      ['investment', 'Altın', 5000, '2026-07-01'],
    ])
  })
})

describe('yedek', () => {
  it('yedek alınıp geri yüklendiğinde veri aynı kalır (borçlar dahil)', () => {
    const data = {
      ...defaultData(),
      debts: [{ id: 'd', type: 'kredi' as const, name: 'Konut', amount: 250000 }],
      assets: [{ id: 'a', type: 'nakit' as const, name: 'Cüzdan', amount: 1200 }],
    }
    expect(parseBackup(createBackup(data))).toEqual(data)
  })

  it('başka uygulamanın dosyasını reddeder', () => {
    expect(() => parseBackup(JSON.stringify({ app: 'baska', data: {} }))).toThrow(
      'Bu dosya Defter yedeği değil',
    )
  })
})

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
      'Bu dosya TUDAR yedeği değil',
    )
  })
})

describe('kart bağlantısı (debtId)', () => {
  it('eski kayıtlar debtId olmadan okunur; geçerli debtId korunur, bozuk olan atılır', () => {
    const data = normalizeData({
      entries: [
        { id: 'a', month: '2027-01', date: '2027-01-02', kind: 'expense', category: 'Market', amount: 10, note: '', createdAt: '' },
        { id: 'b', month: '2027-01', date: '2027-01-03', kind: 'expense', category: 'Market', amount: 20, note: '', createdAt: '', debtId: 'k' },
        { id: 'c', month: '2027-01', date: '2027-01-04', kind: 'expense', category: 'Market', amount: 30, note: '', createdAt: '', debtId: 5 },
      ],
    })
    expect(data.entries.map((e) => e.debtId)).toEqual([undefined, 'k', undefined])
    expect('debtId' in data.entries[0]).toBe(false)
  })
})

describe('döviz alımı (currency)', () => {
  it('geçerli para birimi korunur, bilinmeyen değer atılır', () => {
    const e = { month: '2027-01', date: '2027-01-02', kind: 'investment', category: 'Döviz', amount: 10, note: '', createdAt: '' }
    const data = normalizeData({ entries: [{ ...e, id: 'a', currency: 'usd' }, { ...e, id: 'b', currency: 'gbp' }, { ...e, id: 'c' }] })
    expect(data.entries.map((x) => x.currency)).toEqual(['usd', undefined, undefined])
  })
})

describe('son yedek tarihi (lastBackupAt)', () => {
  it('eski veride yoktur; geçerli tarih korunur, bozuk değer atılır', () => {
    expect(normalizeData({}).lastBackupAt).toBeUndefined()
    expect(normalizeData({ lastBackupAt: '2027-01-01' }).lastBackupAt).toBe('2027-01-01')
    expect(normalizeData({ lastBackupAt: 'dün' }).lastBackupAt).toBeUndefined()
  })
})

describe('açılış kilidi (appLock)', () => {
  it('eski veride kapalıdır; yalnızca true değeri açar', () => {
    expect(normalizeData({}).appLock).toBe(false)
    expect(normalizeData({ appLock: true }).appLock).toBe(true)
    expect(normalizeData({ appLock: 'evet' }).appLock).toBe(false)
  })
})

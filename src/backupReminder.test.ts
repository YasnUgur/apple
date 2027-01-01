import { describe, expect, it } from 'vitest'
import { backupReminder } from './backupReminder'

describe('yedek hatırlatması', () => {
  it('boş uygulamada hatırlatmaz', () => {
    expect(backupReminder(undefined, '2027-01-01', false)).toBeNull()
  })

  it('veri var ama hiç yedek yoksa hatırlatır', () => {
    expect(backupReminder(undefined, '2027-01-01', true)).toEqual({ kind: 'never' })
    expect(backupReminder('bozuk', '2027-01-01', true)).toEqual({ kind: 'never' })
  })

  it('son yedek 30 günden eskiyse gün sayısıyla hatırlatır', () => {
    expect(backupReminder('2026-12-02', '2027-01-01', true)).toEqual({ kind: 'old', days: 30 })
    expect(backupReminder('2026-12-03', '2027-01-01', true)).toBeNull()
  })

  it('yaz saati ve ay/yıl geçişlerinde gün sayısını doğru hesaplar', () => {
    expect(backupReminder('2026-03-01', '2026-04-15', true)).toEqual({ kind: 'old', days: 45 })
    expect(backupReminder('2024-02-01', '2024-03-02', true)).toEqual({ kind: 'old', days: 30 })
  })
})

/** Yedek hatırlatması: veri varken hiç yedek alınmadıysa ya da son yedek eskiyse. */
export const BACKUP_EVERY_DAYS = 30

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function dayNumber(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  return Date.UTC(y, m - 1, d) / 86_400_000
}

export type BackupReminder = { kind: 'never' } | { kind: 'old'; days: number }

/**
 * @param lastBackupAt son yedek tarihi (YYYY-MM-DD) ya da undefined
 * @param today bugünün tarihi (YYYY-MM-DD)
 * @param hasData korunacak kayıt var mı (boş uygulamada hatırlatma gösterilmez)
 */
export function backupReminder(
  lastBackupAt: string | undefined,
  today: string,
  hasData: boolean,
  everyDays = BACKUP_EVERY_DAYS,
): BackupReminder | null {
  if (!hasData) return null
  if (!lastBackupAt || !DATE_RE.test(lastBackupAt)) return { kind: 'never' }
  const days = Math.floor(dayNumber(today) - dayNumber(lastBackupAt))
  return days >= everyDays ? { kind: 'old', days } : null
}

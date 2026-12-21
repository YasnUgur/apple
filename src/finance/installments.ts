import { allocate, money, type CurrencyCode } from './money'

export type Installment = { index: number; month: string; amount: number }

/** 'YYYY-MM' ayına n ay ekler. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`
}

/**
 * Taksitli tutarı aylara böler. Kuruş kaybolmaz: artan kuruşlar ilk taksitlere eklenir.
 * 1.000,00 TL / 3 taksit → 333,34 + 333,33 + 333,33
 */
export function installmentSchedule(
  total: number,
  currency: CurrencyCode,
  count: number,
  firstMonth: string,
): Installment[] {
  if (!/^\d{4}-\d{2}$/.test(firstMonth)) throw new RangeError(`Geçersiz ay: ${firstMonth}`)
  return allocate(money(total, currency), count).map((part, index) => ({
    index: index + 1,
    month: addMonths(firstMonth, index),
    amount: part.minor,
  }))
}

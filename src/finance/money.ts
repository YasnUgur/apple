/**
 * Para tutarları her zaman en küçük birimde (kuruş, cent) tam sayı olarak tutulur.
 * Böylece 0,1 + 0,2 gibi kayan nokta hataları oluşmaz.
 */

export type CurrencyCode = string

export type Money = {
  /** En küçük birimde tutar (ör. 1.250,50 TL → 125050). Tam sayıdır. */
  readonly minor: number
  readonly currency: CurrencyCode
}

const MINOR_DIGITS: Record<string, number> = { JPY: 0 }

export function minorDigits(currency: CurrencyCode): number {
  return MINOR_DIGITS[currency] ?? 2
}

function scale(currency: CurrencyCode): number {
  return 10 ** minorDigits(currency)
}

/** Yarımı sıfırdan uzağa yuvarlar (2,5 → 3, −2,5 → −3). */
export function roundHalfAwayFromZero(x: number): number {
  // toPrecision, 1.005 * 100 = 100.49999… gibi ikili gösterim hatalarını giderir.
  const cleaned = Number(x.toPrecision(15))
  const r = Math.round(Math.abs(cleaned))
  return cleaned < 0 ? -r : r
}

function assertMinor(minor: number): void {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`Tutar tam sayı olmalı (en küçük birimde): ${minor}`)
  }
}

export function money(minor: number, currency: CurrencyCode): Money {
  assertMinor(minor)
  return { minor: minor === 0 ? 0 : minor, currency }
}

/** Ondalık tutarı (ör. 1250.5) en küçük birime çevirir. */
export function fromDecimal(amount: number, currency: CurrencyCode): Money {
  if (!Number.isFinite(amount)) throw new RangeError(`Geçersiz tutar: ${amount}`)
  return money(roundHalfAwayFromZero(amount * scale(currency)), currency)
}

export function toDecimal(m: Money): number {
  return m.minor / scale(m.currency)
}

export function zero(currency: CurrencyCode): Money {
  return money(0, currency)
}

function assertSameCurrency(a: Money, b: Money): void {
  if (a.currency !== b.currency) {
    throw new Error(`Para birimleri farklı: ${a.currency} ve ${b.currency}`)
  }
}

export function add(a: Money, b: Money): Money {
  assertSameCurrency(a, b)
  return money(a.minor + b.minor, a.currency)
}

export function subtract(a: Money, b: Money): Money {
  assertSameCurrency(a, b)
  return money(a.minor - b.minor, a.currency)
}

export function negate(a: Money): Money {
  return money(-a.minor, a.currency)
}

/** Tutarı bir katsayıyla çarpar (ör. miktar × birim fiyat) ve yuvarlar. */
export function multiply(a: Money, factor: number): Money {
  if (!Number.isFinite(factor)) throw new RangeError(`Geçersiz çarpan: ${factor}`)
  return money(roundHalfAwayFromZero(a.minor * factor), a.currency)
}

export function sum(items: readonly Money[], currency: CurrencyCode): Money {
  return items.reduce((acc, m) => add(acc, m), zero(currency))
}

export function compare(a: Money, b: Money): number {
  assertSameCurrency(a, b)
  return Math.sign(a.minor - b.minor)
}

export function isZero(a: Money): boolean {
  return a.minor === 0
}

/**
 * Tutarı n parçaya böler; kuruşlar kaybolmaz, artan kuruşlar ilk parçalara dağıtılır.
 * 100,00 TL / 3 → 33,34 + 33,33 + 33,33
 */
export function allocate(total: Money, parts: number): Money[] {
  if (!Number.isInteger(parts) || parts < 1) {
    throw new RangeError(`Parça sayısı pozitif tam sayı olmalı: ${parts}`)
  }
  const sign = total.minor < 0 ? -1 : 1
  const abs = Math.abs(total.minor)
  const base = Math.floor(abs / parts)
  const remainder = abs - base * parts
  return Array.from({ length: parts }, (_, i) =>
    money(sign * (base + (i < remainder ? 1 : 0)), total.currency),
  )
}

export function formatMoney(m: Money, locale = 'tr-TR'): string {
  const digits = minorDigits(m.currency)
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: m.currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(toDecimal(m))
}

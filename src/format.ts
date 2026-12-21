const tr = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 0,
})

const trDec = new Intl.NumberFormat('tr-TR', {
  style: 'currency',
  currency: 'TRY',
  maximumFractionDigits: 2,
})

export function tl(n: number, decimals = false): string {
  return decimals ? trDec.format(n) : tr.format(n)
}

export function num(n: number, digits = 2): string {
  return new Intl.NumberFormat('tr-TR', {
    maximumFractionDigits: digits,
  }).format(n)
}

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return new Intl.DateTimeFormat('tr-TR', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(y, m - 1, 1))
}

export function shortDate(iso: string): string {
  const value = iso.length === 10 ? `${iso}T12:00:00` : iso
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(value))
}

/**
 * Kullanıcının yazdığı tutarı sayıya çevirir. Türkçe ("1.234,56") ve
 * İngilizce ("1234.56") yazımı kabul eder. Geçersiz girişte NaN döner.
 *
 * Kurallar:
 * - Hem "." hem "," varsa sondaki ondalık ayırıcıdır, diğeri binlik.
 * - Tek "," ondalıktır; birden çok "," binliktir.
 * - Birden çok "." binliktir. Tek "." ondalıktır; ancak "1.500" gibi
 *   1–3 haneden sonra tam 3 hane geliyorsa Türkçe binlik sayılır.
 */
export function parseAmount(raw: string): number {
  const s = raw.replace(/[\s\u00a0₺]/g, '').replace(/TL$/i, '')
  if (!/^-?[\d.,]+$/.test(s) || !/\d/.test(s)) return Number.NaN

  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  let normalized: string

  if (lastDot !== -1 && lastComma !== -1) {
    const decimal = lastDot > lastComma ? '.' : ','
    const thousands = decimal === '.' ? ',' : '.'
    normalized = s.split(thousands).join('').replace(decimal, '.')
  } else if (lastComma !== -1) {
    const parts = s.split(',')
    normalized = parts.length === 2 ? parts.join('.') : parts.join('')
  } else if (lastDot !== -1) {
    const parts = s.split('.')
    if (parts.length > 2) {
      normalized = parts.join('')
    } else {
      const [int, frac] = parts
      const intDigits = int.replace('-', '')
      const looksLikeThousands =
        frac.length === 3 && intDigits.length >= 1 && intDigits.length <= 3 && intDigits !== '0'
      normalized = looksLikeThousands ? int + frac : s
    }
  } else {
    normalized = s
  }

  if (!/^-?\d+(\.\d+)?$/.test(normalized)) return Number.NaN
  return Number(normalized)
}

/** Bir sayıyı forma yazılacak Türkçe biçime çevirir: 47.7 → "47,7". */
export function toInputValue(n: number): string {
  return Number.isFinite(n) ? String(n).replace('.', ',') : ''
}

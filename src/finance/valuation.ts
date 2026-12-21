import { minorDigits, roundHalfAwayFromZero, type CurrencyCode } from './money'
import type { Ledger, PriceQuote } from './types'

/** Verilen tarihte veya öncesindeki en güncel fiyat. Gelecekteki fiyatlar kullanılmaz. */
export function priceAt(
  prices: readonly PriceQuote[],
  instrumentId: string,
  date: string,
): PriceQuote | undefined {
  let best: PriceQuote | undefined
  for (const q of prices) {
    if (q.instrumentId !== instrumentId || q.date > date) continue
    if (!best || q.date >= best.date) best = q
  }
  return best
}

/** `quantity` birimin `price` (en küçük birimde) üzerinden değeri. */
export function valueOf(quantity: number, price: number): number {
  return roundHalfAwayFromZero(quantity * price)
}

/**
 * Bir tutarı ana para birimine çevirir. Kur, kodu para birimiyle aynı olan 'fx'
 * enstrümanının o tarihteki fiyatından alınır. Kur yoksa undefined döner.
 */
export function toBase(
  ledger: Pick<Ledger, 'baseCurrency' | 'instruments' | 'prices'>,
  minor: number,
  currency: CurrencyCode,
  date: string,
): number | undefined {
  if (currency === ledger.baseCurrency) return minor
  const fx = ledger.instruments.find(
    (i) => i.assetClass === 'fx' && i.code === currency && i.priceCurrency === ledger.baseCurrency,
  )
  if (!fx) return undefined
  const quote = priceAt(ledger.prices, fx.id, date)
  if (!quote) return undefined
  const units = minor / 10 ** minorDigits(currency)
  return valueOf(units, quote.price)
}

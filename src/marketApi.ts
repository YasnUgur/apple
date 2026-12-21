import { parseAmount } from './format'
import type { MarketRates } from './types'

type TruncgilItem = {
  Buying?: number | string
  Selling?: number | string
  Name?: string
  Type?: string
}

type TruncgilResponse = {
  Update_Date?: string
  USD?: TruncgilItem
  EUR?: TruncgilItem
  GRA?: TruncgilItem
  CEYREKALTIN?: TruncgilItem
  YARIMALTIN?: TruncgilItem
  TAMALTIN?: TruncgilItem
}

export type PriceKey = Exclude<keyof MarketRates, 'updatedAt'>

export const priceKeys: PriceKey[] = ['altinGram', 'ceyrek', 'yarim', 'tam', 'usd', 'eur']

/** API'den gelen, yalnızca geçerli fiyatları içeren sonuç. */
export type MarketQuotes = {
  prices: Partial<Record<PriceKey, number>>
  updatedAt: string
}

const URL = 'https://finans.truncgil.com/v4/today.json'

function toPrice(v: number | string | undefined): number | undefined {
  // Metin gelirse: virgül varsa Türkçe biçim ("6.700,12"), yoksa makine biçimi ("6700.12").
  const n = typeof v === 'string' ? (v.includes(',') ? parseAmount(v) : Number(v.trim())) : v
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : undefined
}

/** Satış fiyatı, yoksa alış fiyatı; ikisi de geçersizse undefined. */
function sellPrice(item?: TruncgilItem): number | undefined {
  return toPrice(item?.Selling) ?? toPrice(item?.Buying)
}

export function parseTruncgil(data: TruncgilResponse, now = new Date()): MarketQuotes {
  const raw: Record<PriceKey, number | undefined> = {
    altinGram: sellPrice(data.GRA),
    ceyrek: sellPrice(data.CEYREKALTIN),
    yarim: sellPrice(data.YARIMALTIN),
    tam: sellPrice(data.TAMALTIN),
    usd: sellPrice(data.USD),
    eur: sellPrice(data.EUR),
  }
  const prices: MarketQuotes['prices'] = {}
  for (const k of priceKeys) {
    const v = raw[k]
    if (v !== undefined) prices[k] = v
  }

  const parsedDate = data.Update_Date ? new Date(data.Update_Date.replace(' ', 'T')) : null
  const updatedAt =
    parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : now.toISOString()

  return { prices, updatedAt }
}

/**
 * Gelen fiyatları mevcut fiyatların üzerine yazar. API'de eksik ya da
 * geçersiz olan fiyatlar önceki değerini korur; hiçbir fiyat 0'a düşmez.
 */
export function mergeMarket(
  current: MarketRates,
  quotes: MarketQuotes,
): { market: MarketRates; missing: PriceKey[] } {
  const missing = priceKeys.filter((k) => quotes.prices[k] === undefined)
  if (missing.length === priceKeys.length) return { market: current, missing }
  return {
    market: { ...current, ...quotes.prices, updatedAt: quotes.updatedAt },
    missing,
  }
}

export async function fetchMarketRates(): Promise<MarketQuotes> {
  const res = await fetch(URL, { cache: 'no-store' })
  if (!res.ok) throw new Error('Piyasa verisi alınamadı')
  const quotes = parseTruncgil((await res.json()) as TruncgilResponse)
  if (Object.keys(quotes.prices).length === 0) {
    throw new Error('Piyasa verisi geçersiz')
  }
  return quotes
}

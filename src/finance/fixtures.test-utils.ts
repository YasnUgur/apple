import type { Account, Instrument, Ledger, PriceQuote, Transaction } from './types'

export const TRY = 'TRY'
export const tl = (amount: number) => Math.round(amount * 100)

export const accounts: Account[] = [
  { id: 'bank', name: 'Maaş hesabı', kind: 'bank', currency: TRY, openingBalance: 0 },
  { id: 'cash', name: 'Cüzdan', kind: 'cash', currency: TRY, openingBalance: 0 },
  { id: 'card', name: 'Bonus kart', kind: 'credit_card', currency: TRY, openingBalance: 0 },
  { id: 'loan', name: 'İhtiyaç kredisi', kind: 'loan', currency: TRY, openingBalance: 0 },
  { id: 'usd', name: 'Dolar hesabı', kind: 'bank', currency: 'USD', openingBalance: 0 },
]

export const instruments: Instrument[] = [
  { id: 'gram', code: 'XAU_GRAM', name: 'Gram altın', assetClass: 'gold', unit: 'gr', priceCurrency: TRY },
  { id: 'ceyrek', code: 'CEYREK', name: 'Çeyrek altın', assetClass: 'gold', unit: 'adet', priceCurrency: TRY },
  { id: 'usdfx', code: 'USD', name: 'Amerikan doları', assetClass: 'fx', unit: 'USD', priceCurrency: TRY },
]

export function ledger(transactions: Transaction[], prices: PriceQuote[] = []): Ledger {
  return { baseCurrency: TRY, accounts, instruments, transactions, prices }
}

let seq = 0
export const id = () => `t${++seq}`

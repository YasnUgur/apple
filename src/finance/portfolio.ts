import type { AssetBuyTx, AssetSellTx, Transaction } from './types'

/** Miktar karşılaştırmalarında kayan nokta artıklarını yok saymak için tolerans. */
export const QUANTITY_EPSILON = 1e-9

export type Lot = {
  buyTxId: string
  instrumentId: string
  date: string
  quantity: number
  /** Bu lotun kalan maliyeti (en küçük birimde, alış işleminin para biriminde) */
  cost: number
  currency: string
}

export type RealizedGain = {
  sellTxId: string
  instrumentId: string
  date: string
  quantity: number
  proceeds: number
  cost: number
  gain: number
  currency: string
}

export type Position = {
  instrumentId: string
  quantity: number
  cost: number
  lots: Lot[]
}

export type PortfolioIssue = { txId: string; message: string }

export type Portfolio = {
  positions: Map<string, Position>
  realized: RealizedGain[]
  issues: PortfolioIssue[]
}

/** İşlemleri tarihe göre sıralar; aynı gündekiler girildikleri sırayı korur. */
export function sortByDate<T extends { date: string }>(items: readonly T[]): T[] {
  return items
    .map((item, index) => ({ item, index }))
    .sort((a, b) => a.item.date.localeCompare(b.item.date) || a.index - b.index)
    .map((x) => x.item)
}

/**
 * Alım-satım işlemlerinden açık lotları ve gerçekleşmiş kâr/zararı FIFO
 * (ilk giren ilk çıkar) yöntemiyle hesaplar.
 */
export function buildPortfolio(transactions: readonly Transaction[], asOf?: string): Portfolio {
  const lotsByInstrument = new Map<string, Lot[]>()
  const realized: RealizedGain[] = []
  const issues: PortfolioIssue[] = []

  const trades = sortByDate(
    transactions.filter(
      (t): t is AssetBuyTx | AssetSellTx =>
        (t.kind === 'asset_buy' || t.kind === 'asset_sell') && (!asOf || t.date <= asOf),
    ),
  )

  for (const tx of trades) {
    const lots = lotsByInstrument.get(tx.instrumentId) ?? []
    lotsByInstrument.set(tx.instrumentId, lots)

    if (tx.kind === 'asset_buy') {
      lots.push({
        buyTxId: tx.id,
        instrumentId: tx.instrumentId,
        date: tx.date,
        quantity: tx.quantity,
        cost: tx.amount,
        currency: tx.currency,
      })
      continue
    }

    let remaining = tx.quantity
    let cost = 0
    while (remaining > QUANTITY_EPSILON && lots.length > 0) {
      const lot = lots[0]
      if (lot.currency !== tx.currency) {
        issues.push({ txId: tx.id, message: 'Satış ve alış para birimleri farklı' })
        break
      }
      const taken = Math.min(lot.quantity, remaining)
      const closesLot = lot.quantity - taken <= QUANTITY_EPSILON
      // Lot tamamen kapanıyorsa kalan maliyetin tamamı alınır; böylece kuruş kaybolmaz.
      const takenCost = closesLot ? lot.cost : Math.round((lot.cost * taken) / lot.quantity)
      cost += takenCost
      remaining -= taken
      if (closesLot) {
        lots.shift()
      } else {
        lot.quantity -= taken
        lot.cost -= takenCost
      }
    }

    const sold = tx.quantity - Math.max(remaining, 0)
    if (remaining > QUANTITY_EPSILON) {
      issues.push({
        txId: tx.id,
        message: `Eldeki miktardan fazla satış: ${remaining.toPrecision(6)} birim eksik`,
      })
    }
    realized.push({
      sellTxId: tx.id,
      instrumentId: tx.instrumentId,
      date: tx.date,
      quantity: sold,
      proceeds: tx.amount,
      cost,
      gain: tx.amount - cost,
      currency: tx.currency,
    })
  }

  const positions = new Map<string, Position>()
  for (const [instrumentId, lots] of lotsByInstrument) {
    if (lots.length === 0) continue
    positions.set(instrumentId, {
      instrumentId,
      quantity: lots.reduce((s, l) => s + l.quantity, 0),
      cost: lots.reduce((s, l) => s + l.cost, 0),
      lots,
    })
  }

  return { positions, realized, issues }
}

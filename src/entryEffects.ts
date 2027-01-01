import { roundHalfAwayFromZero } from './finance/money'
import type { Asset, CurrencyType, Debt, FinanceEntry, GoldType } from './types'

/**
 * Bir kaydın varlıklara ve borçlara etkisi. Saf fonksiyonlardır: ekranlar ve store
 * hesap yapmaz, yalnızca bunları çağırır.
 *
 * Kurallar (AGENTS.md):
 * - Altın ve döviz alımı gider değildir; yatırım kaydıdır ve aynı türdeki varlığı artırır.
 * - Kartla harcama giderdir; ayrıca seçilen kartın borcunu artırır.
 * - Kart borcu ödemesi ikinci kez gider oluşturmaz; yalnızca borcu azaltır (payDebt).
 */
export type Holdings = { assets: Asset[]; debts: Debt[] }

type UnitType = GoldType | CurrencyType

const unitAssetNames: Record<UnitType, string> = {
  altin: 'Gram altın',
  ceyrek: 'Çeyrek altın',
  yarim: 'Yarım altın',
  tam: 'Tam altın',
  usd: 'Dolar',
  eur: 'Euro',
}

/** TL tutarını kuruşa yuvarlar (0,1 + 0,2 türü kayan nokta hatalarına karşı). */
export function roundTl(n: number): number {
  return roundHalfAwayFromZero(n * 100) / 100
}

/** Gram ve adet miktarlarını 4 haneye yuvarlar (0,1 + 0,2 gram = 0,3 gram). */
export function roundQty(n: number): number {
  return roundHalfAwayFromZero(n * 10_000) / 10_000
}

/** Altın veya döviz alımıysa varlık türü ve miktarı; değilse null. */
function unitBuy(e: FinanceEntry): { type: UnitType; quantity: number } | null {
  const type = e.goldType ?? e.currency
  const quantity = e.quantity ?? 0
  if (e.kind !== 'investment' || !type || !(quantity > 0)) return null
  return { type, quantity }
}

function isCardExpense(e: FinanceEntry): e is FinanceEntry & { debtId: string } {
  return e.kind === 'expense' && typeof e.debtId === 'string' && e.amount > 0
}

function changeUnits(assets: Asset[], type: UnitType, delta: number, newId: () => string): Asset[] {
  const existing = assets.find((a) => a.type === type)
  if (!existing) {
    if (delta <= 0) return assets
    return [...assets, { id: newId(), type, name: unitAssetNames[type], amount: roundQty(delta) }]
  }
  const amount = roundQty(existing.amount + delta)
  if (amount <= 0) return assets.filter((a) => a.id !== existing.id)
  return assets.map((a) => (a.id === existing.id ? { ...a, amount } : a))
}

function changeDebt(debts: Debt[], debtId: string, delta: number): Debt[] {
  return debts.map((d) =>
    d.id === debtId ? { ...d, amount: Math.max(0, roundTl(d.amount + delta)) } : d,
  )
}

/** Yeni kaydın etkisini uygular: altın/döviz alımı varlığı, kartla harcama kart borcunu artırır. */
export function applyEntry(h: Holdings, entry: FinanceEntry, newId: () => string): Holdings {
  const buy = unitBuy(entry)
  if (buy) return { ...h, assets: changeUnits(h.assets, buy.type, buy.quantity, newId) }
  if (isCardExpense(entry)) {
    return { ...h, debts: changeDebt(h.debts, entry.debtId, entry.amount) }
  }
  return h
}

/** Silinen kaydın etkisini geri alır. Varlık sıfıra inerse listeden kalkar; borç sıfırın altına inmez. */
export function revertEntry(h: Holdings, entry: FinanceEntry): Holdings {
  const buy = unitBuy(entry)
  if (buy) return { ...h, assets: changeUnits(h.assets, buy.type, -buy.quantity, () => '') }
  if (isCardExpense(entry)) {
    return { ...h, debts: changeDebt(h.debts, entry.debtId, -entry.amount) }
  }
  return h
}

/** Borç ödemesi: borcu azaltır, gider kaydı oluşturmaz. Fazla ödeme borcu sıfırın altına indirmez. */
export function payDebt(debts: Debt[], debtId: string, amount: number): Debt[] {
  if (!(amount > 0)) return debts
  return changeDebt(debts, debtId, -amount)
}

/** Kartla ödeme seçilebilecek borçlar (kredi kartları). */
export function cardDebts(debts: Debt[]): Debt[] {
  return debts.filter((d) => d.type === 'kredi_karti')
}

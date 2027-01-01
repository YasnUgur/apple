import { roundHalfAwayFromZero } from './finance/money'
import type { Asset, Debt, FinanceEntry, GoldType } from './types'

/**
 * Bir kaydın varlıklara ve borçlara etkisi. Saf fonksiyonlardır: ekranlar ve store
 * hesap yapmaz, yalnızca bunları çağırır.
 *
 * Kurallar (AGENTS.md):
 * - Altın alımı gider değildir; yatırım kaydıdır ve aynı türdeki altın varlığını artırır.
 * - Kartla harcama giderdir; ayrıca seçilen kartın borcunu artırır.
 * - Kart borcu ödemesi ikinci kez gider oluşturmaz; yalnızca borcu azaltır (payDebt).
 */
export type Holdings = { assets: Asset[]; debts: Debt[] }

const goldAssetNames: Record<GoldType, string> = {
  altin: 'Gram altın',
  ceyrek: 'Çeyrek altın',
  yarim: 'Yarım altın',
  tam: 'Tam altın',
}

/** TL tutarını kuruşa yuvarlar (0,1 + 0,2 türü kayan nokta hatalarına karşı). */
export function roundTl(n: number): number {
  return roundHalfAwayFromZero(n * 100) / 100
}

/** Gram ve adet miktarlarını 4 haneye yuvarlar (0,1 + 0,2 gram = 0,3 gram). */
export function roundQty(n: number): number {
  return roundHalfAwayFromZero(n * 10_000) / 10_000
}

function isGoldBuy(e: FinanceEntry): e is FinanceEntry & { goldType: GoldType; quantity: number } {
  return e.kind === 'investment' && Boolean(e.goldType) && (e.quantity ?? 0) > 0
}

function isCardExpense(e: FinanceEntry): e is FinanceEntry & { debtId: string } {
  return e.kind === 'expense' && typeof e.debtId === 'string' && e.amount > 0
}

function changeGold(assets: Asset[], type: GoldType, delta: number, newId: () => string): Asset[] {
  const existing = assets.find((a) => a.type === type)
  if (!existing) {
    if (delta <= 0) return assets
    return [...assets, { id: newId(), type, name: goldAssetNames[type], amount: roundQty(delta) }]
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

/** Yeni kaydın etkisini uygular: altın alımı varlığı, kartla harcama kart borcunu artırır. */
export function applyEntry(h: Holdings, entry: FinanceEntry, newId: () => string): Holdings {
  if (isGoldBuy(entry)) {
    return { ...h, assets: changeGold(h.assets, entry.goldType, entry.quantity, newId) }
  }
  if (isCardExpense(entry)) {
    return { ...h, debts: changeDebt(h.debts, entry.debtId, entry.amount) }
  }
  return h
}

/** Silinen kaydın etkisini geri alır. Varlık sıfıra inerse listeden kalkar; borç sıfırın altına inmez. */
export function revertEntry(h: Holdings, entry: FinanceEntry): Holdings {
  if (isGoldBuy(entry)) {
    return { ...h, assets: changeGold(h.assets, entry.goldType, -entry.quantity, () => '') }
  }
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

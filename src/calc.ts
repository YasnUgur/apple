import { roundHalfAwayFromZero } from './finance/money'
import type { Asset, Debt, FinanceEntry, MarketRates, OvertimeEntry } from './types'

export function sumByKind(entries: FinanceEntry[], month: string, kind: FinanceEntry['kind']): number {
  return entries
    .filter((e) => e.month === month && e.kind === kind)
    .reduce((s, e) => s + e.amount, 0)
}

export function sumIncome(entries: FinanceEntry[], month: string): number {
  return sumByKind(entries, month, 'income')
}

export function sumExpense(entries: FinanceEntry[], month: string): number {
  return sumByKind(entries, month, 'expense')
}

export function sumInvestment(entries: FinanceEntry[], month: string): number {
  return sumByKind(entries, month, 'investment')
}

export function savings(entries: FinanceEntry[], month: string): number {
  return sumIncome(entries, month) - sumExpense(entries, month) - sumInvestment(entries, month)
}

export function monthKeys(entries: FinanceEntry[]): string[] {
  return [...new Set(entries.map((e) => e.month))].sort()
}

export function assetValueTl(asset: Asset, market: MarketRates): number {
  switch (asset.type) {
    case 'altin':
      return asset.amount * market.altinGram
    case 'ceyrek':
      return asset.amount * market.ceyrek
    case 'yarim':
      return asset.amount * market.yarim
    case 'tam':
      return asset.amount * market.tam
    case 'usd':
      return asset.amount * market.usd
    case 'eur':
      return asset.amount * market.eur
    default:
      return asset.amount
  }
}

export function totalAssets(assets: Asset[], market: MarketRates): number {
  return assets.reduce((s, a) => s + assetValueTl(a, market), 0)
}

export function totalDebts(debts: Debt[]): number {
  return debts.reduce((s, d) => s + d.amount, 0)
}

/** Net varlık = varlıkların piyasa değeri − borçlar */
export function netWorth(assets: Asset[], debts: Debt[], market: MarketRates): number {
  return totalAssets(assets, market) - totalDebts(debts)
}

/** Son ödeme tarihi bugün veya sonrasında olan borçlar, en yakından uzağa. */
export function upcomingPayments(
  debts: Debt[],
  today: string,
  limit = 3,
): (Debt & { dueDate: string })[] {
  return debts
    .filter((d): d is Debt & { dueDate: string } =>
      Boolean(d.amount > 0 && d.dueDate && d.dueDate >= today),
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .slice(0, limit)
}

/**
 * Önceki döneme göre yüzde değişim. Önceki değer 0 ise karşılaştırma
 * anlamsız olduğundan null döner (ör. veri olmayan ilk ay).
 */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null
  return ((current - previous) / Math.abs(previous)) * 100
}

export function investmentPortfolioValue(assets: Asset[], market: MarketRates): number {
  return assets
    .filter((a) =>
      ['altin', 'ceyrek', 'yarim', 'tam', 'usd', 'eur', 'hisse', 'fon'].includes(a.type),
    )
    .reduce((s, a) => s + assetValueTl(a, market), 0)
}

export function prevMonthKey(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  const d = new Date(y, m - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function entriesForMonth(entries: FinanceEntry[], month: string, kind?: FinanceEntry['kind']) {
  return entries
    .filter((e) => e.month === month && (!kind || e.kind === kind))
    .sort((a, b) => {
      const da = a.date || a.createdAt
      const db = b.date || b.createdAt
      return db.localeCompare(da)
    })
}

export function goldBuysForMonth(entries: FinanceEntry[], month: string) {
  return entriesForMonth(entries, month, 'investment').filter((e) => e.goldType)
}

export function assetsByType(assets: Asset[]) {
  const map = new Map<Asset['type'], { qty: number; items: Asset[] }>()
  for (const a of assets) {
    const cur = map.get(a.type) ?? { qty: 0, items: [] }
    cur.qty += a.amount
    cur.items.push(a)
    map.set(a.type, cur)
  }
  return map
}

/** TL tutarı kuruşa yuvarlar (0,1 + 0,2 türü kayan nokta hatalarına karşı). */
function roundTl(n: number): number {
  return roundHalfAwayFromZero(n * 100) / 100
}

/** Bir fazla mesai kaydının tahmini tutarı = saat × saat ücreti × çarpan */
export function overtimeAmount(e: Pick<OvertimeEntry, 'hours' | 'hourlyRate' | 'multiplier'>): number {
  return roundTl(e.hours * e.hourlyRate * e.multiplier)
}

/** Aylık maaştan saat ücreti (ör. maaş ÷ 225 saat) */
export function hourlyRateFromSalary(monthlySalary: number, monthlyHours: number): number {
  if (!(monthlySalary > 0) || !(monthlyHours > 0)) return 0
  return roundTl(monthlySalary / monthlyHours)
}

export type OvertimeSummary = { hours: number; amount: number; paid: number; unpaid: number }

/** Ayın fazla mesai özeti. Tutarlar tahminidir ve gelire eklenmez. */
export function overtimeSummary(entries: OvertimeEntry[], month: string): OvertimeSummary {
  const out: OvertimeSummary = { hours: 0, amount: 0, paid: 0, unpaid: 0 }
  for (const e of entries) {
    if (e.month !== month) continue
    const amount = overtimeAmount(e)
    out.hours += e.hours
    out.amount = roundTl(out.amount + amount)
    if (e.paid) out.paid = roundTl(out.paid + amount)
    else out.unpaid = roundTl(out.unpaid + amount)
  }
  out.hours = Math.round(out.hours * 100) / 100
  return out
}

/** Tüm aylardaki ödenmemiş fazla mesai (beklenen alacak) */
export function pendingOvertime(entries: OvertimeEntry[]): number {
  return entries.filter((e) => !e.paid).reduce((s, e) => roundTl(s + overtimeAmount(e)), 0)
}

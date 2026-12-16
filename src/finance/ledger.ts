import { buildPortfolio, sortByDate } from './portfolio'
import type { Account, Ledger, Transaction } from './types'
import { priceAt, toBase, valueOf } from './valuation'

export type AccountEffect = { accountId: string; delta: number }

/**
 * Bir işlemin hesap bakiyelerine etkisi (işlemin para biriminde, en küçük birimde).
 * Bu fonksiyon, "aynı hareket iki kez sayılmaz" kuralının tek kaynağıdır:
 * her işlem bakiyeleri bir kez değiştirir; gelir/gider toplamları ise yalnızca
 * 'income' ve 'expense' türlerinden hesaplanır.
 */
export function accountEffects(tx: Transaction): AccountEffect[] {
  switch (tx.kind) {
    case 'income':
      return [{ accountId: tx.toAccountId, delta: tx.amount }]
    case 'expense':
      return [{ accountId: tx.fromAccountId, delta: -tx.amount }]
    case 'transfer':
    case 'card_payment':
      return [
        { accountId: tx.fromAccountId, delta: -tx.amount },
        { accountId: tx.toAccountId, delta: tx.amount },
      ]
    case 'asset_buy':
      return [{ accountId: tx.fromAccountId, delta: -tx.amount }]
    case 'asset_sell':
      return [{ accountId: tx.toAccountId, delta: tx.amount }]
    case 'adjustment':
      return [{ accountId: tx.accountId, delta: tx.direction === 'increase' ? tx.amount : -tx.amount }]
  }
}

export type ValidationIssue = { txId?: string; accountId?: string; message: string }

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/** Veri tutarlılığını denetler. Boş liste = sorun yok. */
export function validateLedger(ledger: Ledger): ValidationIssue[] {
  const issues: ValidationIssue[] = []
  const accounts = new Map(ledger.accounts.map((a) => [a.id, a]))
  const instruments = new Map(ledger.instruments.map((i) => [i.id, i]))

  const accountIds = new Set<string>()
  for (const a of ledger.accounts) {
    if (accountIds.has(a.id)) issues.push({ accountId: a.id, message: 'Aynı hesap kimliği iki kez var' })
    accountIds.add(a.id)
    if (!Number.isSafeInteger(a.openingBalance)) {
      issues.push({ accountId: a.id, message: 'Açılış bakiyesi tam sayı olmalı' })
    }
  }

  const txIds = new Set<string>()
  for (const tx of ledger.transactions) {
    const fail = (message: string) => issues.push({ txId: tx.id, message })

    if (txIds.has(tx.id)) fail('Aynı işlem iki kez kayıtlı')
    txIds.add(tx.id)

    if (!Number.isSafeInteger(tx.amount) || tx.amount <= 0) fail('Tutar pozitif tam sayı olmalı')
    if (!DATE_RE.test(tx.date)) fail('Tarih YYYY-AA-GG biçiminde olmalı')

    for (const { accountId } of accountEffects(tx)) {
      const account = accounts.get(accountId)
      if (!account) fail(`Bilinmeyen hesap: ${accountId}`)
      else if (account.currency !== tx.currency) {
        fail(`İşlem (${tx.currency}) ve hesap (${account.currency}) para birimi farklı`)
      }
    }

    if (tx.kind === 'transfer' || tx.kind === 'card_payment') {
      if (tx.fromAccountId === tx.toAccountId) fail('Kaynak ve hedef hesap aynı olamaz')
    }
    if (tx.kind === 'card_payment') {
      const target = accounts.get(tx.toAccountId)
      if (target && target.kind !== 'credit_card' && target.kind !== 'loan') {
        fail('Borç ödemesinin hedefi kredi kartı veya kredi hesabı olmalı')
      }
    }
    if (tx.kind === 'asset_buy' || tx.kind === 'asset_sell') {
      const instrument = instruments.get(tx.instrumentId)
      if (!instrument) fail(`Bilinmeyen enstrüman: ${tx.instrumentId}`)
      else if (instrument.priceCurrency !== tx.currency) {
        fail('Alım/satım tutarı enstrümanın fiyat para biriminde olmalı')
      }
      if (!Number.isFinite(tx.quantity) || tx.quantity <= 0) fail('Miktar pozitif olmalı')
    }
  }

  for (const issue of buildPortfolio(ledger.transactions).issues) issues.push(issue)
  return issues
}

/** Hesap bakiyeleri (hesabın para biriminde). `asOf` verilirse o günün sonundaki bakiye. */
export function accountBalances(ledger: Pick<Ledger, 'accounts' | 'transactions'>, asOf?: string) {
  const balances = new Map<string, number>(ledger.accounts.map((a) => [a.id, a.openingBalance]))
  for (const tx of ledger.transactions) {
    if (asOf && tx.date > asOf) continue
    for (const { accountId, delta } of accountEffects(tx)) {
      if (balances.has(accountId)) balances.set(accountId, (balances.get(accountId) ?? 0) + delta)
    }
  }
  return balances
}

export type MonthlySummary = {
  /** Gelir toplamı (ana para biriminde) */
  income: number
  /** Gider toplamı: yalnızca 'expense' işlemleri. Kart ödemesi, aktarım ve varlık alımı dahil değil. */
  expense: number
  /** Birikim = gelir − gider */
  savings: number
  /** Birikim oranı (0–1 arası; gelir yoksa null) */
  savingsRate: number | null
  /** Bu ay varlığa dönüştürülen tutar (bilgi amaçlı; birikimi azaltmaz) */
  invested: number
  /** Bu ay satılan varlıklardan gelen tutar */
  divested: number
  /** Kuru bulunamadığı için toplama katılamayan işlemler */
  unconverted: string[]
}

/** 'YYYY-MM' ayının özeti. Tutarlar ana para biriminde, en küçük birimde. */
export function monthlySummary(ledger: Ledger, month: string): MonthlySummary {
  const out: MonthlySummary = {
    income: 0,
    expense: 0,
    savings: 0,
    savingsRate: null,
    invested: 0,
    divested: 0,
    unconverted: [],
  }
  for (const tx of ledger.transactions) {
    if (!tx.date.startsWith(`${month}-`)) continue
    const key =
      tx.kind === 'income'
        ? 'income'
        : tx.kind === 'expense'
          ? 'expense'
          : tx.kind === 'asset_buy'
            ? 'invested'
            : tx.kind === 'asset_sell'
              ? 'divested'
              : null
    if (!key) continue
    const value = toBase(ledger, tx.amount, tx.currency, tx.date)
    if (value === undefined) {
      out.unconverted.push(tx.id)
      continue
    }
    out[key] += value
  }
  out.savings = out.income - out.expense
  out.savingsRate = out.income > 0 ? out.savings / out.income : null
  return out
}

export type HoldingValue = {
  instrumentId: string
  quantity: number
  /** Açık lotların maliyeti (ana para biriminde) */
  cost: number
  /** Piyasa değeri (ana para biriminde); fiyat yoksa maliyetle değerlenir */
  value: number
  /** Gerçekleşmemiş kâr/zarar = değer − maliyet */
  unrealizedGain: number
  priced: boolean
}

export type NetWorth = {
  /** Pozitif bakiyeli hesaplar + yatırımların piyasa değeri */
  assets: number
  /** Negatif bakiyeli hesaplar (kart borcu, kredi, eksi bakiye), pozitif sayı olarak */
  liabilities: number
  /** Net varlık = varlıklar − borçlar */
  net: number
  holdings: HoldingValue[]
  /** Toplam gerçekleşmiş kâr/zarar (asOf tarihine kadar, ana para biriminde) */
  realizedGain: number
  /** Fiyatı veya kuru bulunamayanlar (maliyetle ya da hiç değerlenmedi) */
  missing: string[]
}

/** `asOf` gününün sonundaki net varlık. Her değer o tarihteki fiyat ve kurla hesaplanır. */
export function netWorth(ledger: Ledger, asOf: string): NetWorth {
  const missing: string[] = []
  let assets = 0
  let liabilities = 0

  const balances = accountBalances(ledger, asOf)
  for (const account of ledger.accounts) {
    const balance = balances.get(account.id) ?? 0
    if (balance === 0) continue
    const value = toBase(ledger, balance, account.currency, asOf)
    if (value === undefined) {
      missing.push(`kur:${account.currency}`)
      continue
    }
    if (value > 0) assets += value
    else liabilities += -value
  }

  const portfolio = buildPortfolio(ledger.transactions, asOf)
  const holdings: HoldingValue[] = []
  for (const position of portfolio.positions.values()) {
    const instrument = ledger.instruments.find((i) => i.id === position.instrumentId)
    const currency = instrument?.priceCurrency ?? ledger.baseCurrency
    const quote = priceAt(ledger.prices, position.instrumentId, asOf)
    const nativeValue = quote ? valueOf(position.quantity, quote.price) : position.cost
    if (!quote) missing.push(`fiyat:${position.instrumentId}`)

    const value = toBase(ledger, nativeValue, currency, asOf)
    const cost = toBase(ledger, position.cost, currency, asOf)
    if (value === undefined || cost === undefined) {
      missing.push(`kur:${currency}`)
      continue
    }
    assets += value
    holdings.push({
      instrumentId: position.instrumentId,
      quantity: position.quantity,
      cost,
      value,
      unrealizedGain: value - cost,
      priced: Boolean(quote),
    })
  }

  let realizedGain = 0
  for (const r of portfolio.realized) {
    const gain = toBase(ledger, r.gain, r.currency, r.date)
    if (gain === undefined) missing.push(`kur:${r.currency}`)
    else realizedGain += gain
  }

  return {
    assets,
    liabilities,
    net: assets - liabilities,
    holdings,
    realizedGain,
    missing: [...new Set(missing)],
  }
}

/** İşlemleri tarihe göre sıralı döndürür (aynı gün içinde giriş sırası korunur). */
export function transactionsByDate(ledger: Pick<Ledger, 'transactions'>): Transaction[] {
  return sortByDate(ledger.transactions)
}

export function isLiabilityAccount(account: Account): boolean {
  return account.kind === 'credit_card' || account.kind === 'loan'
}

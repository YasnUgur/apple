import type { CurrencyCode } from './money'

/**
 * Hedef veri modeli: hesaplar + işlemler. Bakiyeler saklanmaz, işlemlerden türetilir.
 * Tüm tutarlar en küçük birimde (kuruş) tam sayıdır. Tarihler 'YYYY-MM-DD' biçimindedir.
 */

export type AccountKind = 'cash' | 'bank' | 'credit_card' | 'loan' | 'investment'

export type Account = {
  id: string
  name: string
  kind: AccountKind
  currency: CurrencyCode
  /**
   * Açılış bakiyesi (en küçük birimde, işaretli). Varlık hesaplarında pozitif;
   * borç hesaplarında (kart, kredi) borç negatif yazılır: 5.000 TL kart borcu → −500000.
   */
  openingBalance: number
  archived?: boolean
}

export type AssetClass = 'gold' | 'fx' | 'stock' | 'fund' | 'other'

export type Instrument = {
  id: string
  /** Ör. XAU_GRAM, CEYREK, USD, THYAO. Döviz enstrümanlarında kod = para birimi. */
  code: string
  name: string
  assetClass: AssetClass
  /** Ör. 'gr', 'adet', 'USD' */
  unit: string
  /** Fiyatın para birimi (genelde ana para birimi, TRY) */
  priceCurrency: CurrencyCode
}

export type PriceQuote = {
  instrumentId: string
  /** 'YYYY-MM-DD' */
  date: string
  /** 1 birimin fiyatı, en küçük birimde */
  price: number
  source?: string
}

type TransactionBase = {
  id: string
  date: string
  /** Pozitif tam sayı, en küçük birimde */
  amount: number
  currency: CurrencyCode
  note?: string
}

/** Gelir: hesaba para girer. */
export type IncomeTx = TransactionBase & {
  kind: 'income'
  toAccountId: string
  categoryId?: string
}

/** Gider: hesaptan para çıkar. Kaynak kredi kartıysa kart borcu artar. */
export type ExpenseTx = TransactionBase & {
  kind: 'expense'
  fromAccountId: string
  categoryId?: string
}

/** Kendi hesapları arasında aktarım. Gelir ya da gider değildir. */
export type TransferTx = TransactionBase & {
  kind: 'transfer'
  fromAccountId: string
  toAccountId: string
}

/** Kart veya kredi borcu ödemesi: bir aktarımdır, ikinci kez gider oluşturmaz. */
export type DebtPaymentTx = TransactionBase & {
  kind: 'card_payment'
  fromAccountId: string
  /** credit_card veya loan türünde hesap */
  toAccountId: string
}

/** Varlık alımı: nakit varlığa dönüşür, gider değildir. amount = ödenen toplam (komisyon dahil). */
export type AssetBuyTx = TransactionBase & {
  kind: 'asset_buy'
  fromAccountId: string
  instrumentId: string
  quantity: number
}

/** Varlık satımı: varlık nakde döner. amount = eline geçen net tutar. */
export type AssetSellTx = TransactionBase & {
  kind: 'asset_sell'
  toAccountId: string
  instrumentId: string
  quantity: number
}

/** Bakiye düzeltmesi (sayım farkı vb.). Gelir veya gider sayılmaz. */
export type AdjustmentTx = TransactionBase & {
  kind: 'adjustment'
  accountId: string
  direction: 'increase' | 'decrease'
}

export type Transaction =
  | IncomeTx
  | ExpenseTx
  | TransferTx
  | DebtPaymentTx
  | AssetBuyTx
  | AssetSellTx
  | AdjustmentTx

export type TransactionKind = Transaction['kind']

export type Ledger = {
  baseCurrency: CurrencyCode
  accounts: Account[]
  instruments: Instrument[]
  transactions: Transaction[]
  prices: PriceQuote[]
}

export type AssetType =
  | 'banka'
  | 'nakit'
  | 'altin'
  | 'ceyrek'
  | 'yarim'
  | 'tam'
  | 'usd'
  | 'eur'
  | 'hisse'
  | 'fon'
  | 'diger'

export type GoldType = 'altin' | 'ceyrek' | 'yarim' | 'tam'

export type CurrencyType = 'usd' | 'eur'

export type EntryKind = 'income' | 'expense' | 'investment'

export type FinanceEntry = {
  id: string
  month: string
  date: string
  kind: EntryKind
  category: string
  amount: number
  note: string
  createdAt: string
  goldType?: GoldType
  /** Döviz alımında para birimi; miktar (quantity) ve kur (unitPrice) ile birlikte. */
  currency?: CurrencyType
  quantity?: number
  unitPrice?: number
  /** Kartla yapılan giderde kartın (kredi_karti borcu) kimliği; kart borcunu artırır. */
  debtId?: string
}

export type Asset = {
  id: string
  type: AssetType
  name: string
  amount: number
}

export type DebtType = 'kredi_karti' | 'kredi' | 'taksit' | 'diger'

export type Debt = {
  id: string
  type: DebtType
  name: string
  /** Güncel kalan borç (TL) */
  amount: number
  /** Son ödeme tarihi (YYYY-MM-DD), opsiyonel */
  dueDate?: string
}

/** Fazla mesai türü ve ücret çarpanı (ör. 1,5 kat). Firmaya göre kullanıcı değiştirir. */
export type OvertimeRate = {
  id: string
  name: string
  multiplier: number
}

export type OvertimeSettings = {
  /** Normal saat ücreti (TL) */
  hourlyRate: number
  /** Aylık maaştan saat ücreti hesaplarken kullanılan aylık çalışma saati */
  monthlyHours: number
  rates: OvertimeRate[]
}

/**
 * Fazla mesai kaydı. Saat ücreti ve çarpan kayıt anındaki değerle saklanır;
 * ayarlar sonradan değişse de geçmiş kayıtların tutarı değişmez.
 * Ödenene kadar "beklenen alacak"tır; gelire otomatik eklenmez.
 */
export type OvertimeEntry = {
  id: string
  date: string
  month: string
  hours: number
  rateName: string
  multiplier: number
  hourlyRate: number
  note: string
  paid: boolean
}

export type MarketRates = {
  altinGram: number
  ceyrek: number
  yarim: number
  tam: number
  usd: number
  eur: number
  updatedAt: string
}

export type AppData = {
  entries: FinanceEntry[]
  assets: Asset[]
  debts: Debt[]
  overtime: OvertimeEntry[]
  overtimeSettings: OvertimeSettings
  market: MarketRates
  hideNetWorth: boolean
  /** Açılışta Face ID / cihaz şifresi iste (yalnızca iOS uygulamasında). */
  appLock: boolean
  /** Son yedek tarihi (YYYY-MM-DD); yedek hatırlatması için. */
  lastBackupAt?: string
}

export type TabId = 'dashboard' | 'monthly' | 'overtime' | 'assets' | 'market' | 'analysis'

/** Eski ay toplam modeli — sadece migration için */
export type LegacyMonthlyFinance = {
  month: string
  income: { maas: number; ek: number; diger: number }
  expense: {
    krediKarti: number
    nakit: number
    kira: number
    faturalar: number
    diger: number
  }
  investment: {
    altin: number
    doviz: number
    hisse: number
    fon: number
    diger: number
  }
}

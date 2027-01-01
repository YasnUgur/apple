import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type {
  AppData,
  Asset,
  Debt,
  FinanceEntry,
  MarketRates,
  OvertimeEntry,
  OvertimeSettings,
} from './types'
import {
  currentMonthKey,
  hasStoredData,
  loadData,
  monthFromDate,
  normalizeData,
  saveData,
  todayKey,
  uid,
  upsertAsset,
  upsertById,
} from './storage'
import { applyEntry, payDebt as payDebtPure, revertEntry } from './entryEffects'
import { haptic } from './haptics'
import {
  flushNativeCopy,
  mirrorToNative,
  pickRestore,
  readNativeCopy,
  requestPersistentStorage,
} from './persistence'

type Store = {
  data: AppData
  monthKey: string
  setMonthKey: (k: string) => void
  addEntry: (e: Omit<FinanceEntry, 'id' | 'createdAt'>) => void
  removeEntry: (id: string) => void
  addAsset: (a: Omit<Asset, 'id'>) => void
  updateAsset: (a: Asset) => void
  removeAsset: (id: string) => void
  addDebt: (d: Omit<Debt, 'id'>) => void
  updateDebt: (d: Debt) => void
  removeDebt: (id: string) => void
  /** Borç ödemesi: borcu azaltır, gider yazmaz. */
  payDebt: (id: string, amount: number) => void
  addOvertime: (o: Omit<OvertimeEntry, 'id' | 'month' | 'paid'>) => void
  removeOvertime: (id: string) => void
  setOvertimePaid: (ids: string[], paid: boolean) => void
  setOvertimeSettings: (s: OvertimeSettings) => void
  updateMarket: (m: Partial<MarketRates>) => void
  setMarket: (m: MarketRates) => void
  setHideNetWorth: (v: boolean) => void
  /** Yedek alındı: hatırlatma sayacını sıfırlar. */
  markBackup: () => void
  setAppLock: (v: boolean) => void
  replaceData: (next: AppData) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  // İlk çizimde (efektlerden önce) okunur: tarayıcı depolaması boş mu açıldı?
  const [localHadData] = useState(hasStoredData)
  const [data, setData] = useState<AppData>(() => loadData())
  const [monthKey, setMonthKey] = useState(currentMonthKey)
  // Boş açılışta dosyadaki kopya okunmadan üzerine yazılmaz.
  const restoreChecked = useRef(localHadData)

  useEffect(() => {
    void requestPersistentStorage()
    if (localHadData) return
    let cancelled = false
    void readNativeCopy().then((raw) => {
      if (cancelled) return
      const restored = pickRestore(false, raw)
      restoreChecked.current = true
      if (restored) setData(normalizeData(restored))
    })
    return () => {
      cancelled = true
    }
  }, [localHadData])

  useEffect(() => {
    const json = saveData(data)
    if (restoreChecked.current) mirrorToNative(json)
  }, [data])

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') void flushNativeCopy()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  const addEntry = useCallback((e: Omit<FinanceEntry, 'id' | 'createdAt'>) => {
    void haptic('light')
    setData((d) => {
      const date = e.date || todayKey()
      const entry: FinanceEntry = {
        ...e,
        date,
        month: e.month || monthFromDate(date),
        id: uid(),
        createdAt: new Date().toISOString(),
      }
      const { assets, debts } = applyEntry(d, entry, uid)
      return { ...d, entries: [...d.entries, entry], assets, debts }
    })
  }, [])

  const removeEntry = useCallback((id: string) => {
    void haptic('medium')
    setData((d) => {
      const entry = d.entries.find((x) => x.id === id)
      const { assets, debts } = entry ? revertEntry(d, entry) : d
      return {
        ...d,
        entries: d.entries.filter((x) => x.id !== id),
        assets,
        debts,
      }
    })
  }, [])

  const addAsset = useCallback((a: Omit<Asset, 'id'>) => {
    void haptic('light')
    setData((d) => ({
      ...d,
      assets: upsertAsset(d.assets, { ...a, id: uid() }),
    }))
  }, [])

  const updateAsset = useCallback((a: Asset) => {
    setData((d) => ({ ...d, assets: upsertAsset(d.assets, a) }))
  }, [])

  const removeAsset = useCallback((id: string) => {
    void haptic('medium')
    setData((d) => ({ ...d, assets: d.assets.filter((x) => x.id !== id) }))
  }, [])

  const addDebt = useCallback((d: Omit<Debt, 'id'>) => {
    void haptic('light')
    setData((prev) => ({ ...prev, debts: [...prev.debts, { ...d, id: uid() }] }))
  }, [])

  const updateDebt = useCallback((d: Debt) => {
    setData((prev) => ({ ...prev, debts: upsertById(prev.debts, d) }))
  }, [])

  const removeDebt = useCallback((id: string) => {
    void haptic('medium')
    setData((prev) => ({ ...prev, debts: prev.debts.filter((x) => x.id !== id) }))
  }, [])

  const payDebt = useCallback((id: string, amount: number) => {
    void haptic('success')
    setData((prev) => ({ ...prev, debts: payDebtPure(prev.debts, id, amount) }))
  }, [])

  const addOvertime = useCallback((o: Omit<OvertimeEntry, 'id' | 'month' | 'paid'>) => {
    void haptic('light')
    setData((prev) => ({
      ...prev,
      overtime: [...prev.overtime, { ...o, id: uid(), month: monthFromDate(o.date), paid: false }],
    }))
  }, [])

  const removeOvertime = useCallback((id: string) => {
    void haptic('medium')
    setData((prev) => ({ ...prev, overtime: prev.overtime.filter((x) => x.id !== id) }))
  }, [])

  const setOvertimePaid = useCallback((ids: string[], paid: boolean) => {
    const set = new Set(ids)
    setData((prev) => ({
      ...prev,
      overtime: prev.overtime.map((o) => (set.has(o.id) ? { ...o, paid } : o)),
    }))
  }, [])

  const setOvertimeSettings = useCallback((overtimeSettings: OvertimeSettings) => {
    setData((prev) => ({ ...prev, overtimeSettings }))
  }, [])

  const updateMarket = useCallback((m: Partial<MarketRates>) => {
    setData((d) => ({
      ...d,
      market: { ...d.market, ...m, updatedAt: new Date().toISOString() },
    }))
  }, [])

  const setMarket = useCallback((m: MarketRates) => {
    setData((d) => ({ ...d, market: m }))
  }, [])

  const setHideNetWorth = useCallback((v: boolean) => {
    setData((d) => ({ ...d, hideNetWorth: v }))
  }, [])

  const setAppLock = useCallback((v: boolean) => {
    setData((d) => ({ ...d, appLock: v }))
  }, [])

  const markBackup = useCallback(() => {
    setData((d) => ({ ...d, lastBackupAt: todayKey() }))
  }, [])

  const replaceData = useCallback((next: AppData) => {
    setData(next)
  }, [])

  const value = useMemo(
    () => ({
      data,
      monthKey,
      setMonthKey,
      addEntry,
      removeEntry,
      addAsset,
      updateAsset,
      removeAsset,
      addDebt,
      updateDebt,
      removeDebt,
      payDebt,
      addOvertime,
      removeOvertime,
      setOvertimePaid,
      setOvertimeSettings,
      updateMarket,
      setMarket,
      setHideNetWorth,
      markBackup,
      setAppLock,
      replaceData,
    }),
    [
      data,
      monthKey,
      addEntry,
      removeEntry,
      addAsset,
      updateAsset,
      removeAsset,
      addDebt,
      updateDebt,
      removeDebt,
      payDebt,
      addOvertime,
      removeOvertime,
      setOvertimePaid,
      setOvertimeSettings,
      updateMarket,
      setMarket,
      setHideNetWorth,
      markBackup,
      setAppLock,
      replaceData,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useStore outside provider')
  return v
}

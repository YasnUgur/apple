import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  loadData,
  monthFromDate,
  saveData,
  todayKey,
  uid,
  upsertAsset,
  upsertById,
} from './storage'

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
  addOvertime: (o: Omit<OvertimeEntry, 'id' | 'month' | 'paid'>) => void
  removeOvertime: (id: string) => void
  setOvertimePaid: (ids: string[], paid: boolean) => void
  setOvertimeSettings: (s: OvertimeSettings) => void
  updateMarket: (m: Partial<MarketRates>) => void
  setMarket: (m: MarketRates) => void
  setHideNetWorth: (v: boolean) => void
  replaceData: (next: AppData) => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData())
  const [monthKey, setMonthKey] = useState(currentMonthKey)

  useEffect(() => {
    saveData(data)
  }, [data])

  const addEntry = useCallback((e: Omit<FinanceEntry, 'id' | 'createdAt'>) => {
    setData((d) => {
      const date = e.date || todayKey()
      const entry: FinanceEntry = {
        ...e,
        date,
        month: e.month || monthFromDate(date),
        id: uid(),
        createdAt: new Date().toISOString(),
      }
      let assets = d.assets
      if (entry.goldType && entry.quantity && entry.quantity > 0) {
        const existing = assets.find((a) => a.type === entry.goldType)
        if (existing) {
          assets = upsertAsset(assets, {
            ...existing,
            amount: existing.amount + entry.quantity,
          })
        } else {
          const labels: Record<string, string> = {
            ceyrek: 'Çeyrek altın',
            yarim: 'Yarım altın',
            tam: 'Tam altın',
            altin: 'Gram altın',
          }
          assets = upsertAsset(assets, {
            id: uid(),
            type: entry.goldType,
            name: labels[entry.goldType] ?? 'Altın',
            amount: entry.quantity,
          })
        }
      }
      return { ...d, entries: [...d.entries, entry], assets }
    })
  }, [])

  const removeEntry = useCallback((id: string) => {
    setData((d) => {
      const entry = d.entries.find((x) => x.id === id)
      let assets = d.assets
      if (entry?.goldType && entry.quantity && entry.quantity > 0) {
        const existing = assets.find((a) => a.type === entry.goldType)
        if (existing) {
          const nextQty = existing.amount - entry.quantity
          if (nextQty <= 0) {
            assets = assets.filter((a) => a.id !== existing.id)
          } else {
            assets = upsertAsset(assets, { ...existing, amount: nextQty })
          }
        }
      }
      return {
        ...d,
        entries: d.entries.filter((x) => x.id !== id),
        assets,
      }
    })
  }, [])

  const addAsset = useCallback((a: Omit<Asset, 'id'>) => {
    setData((d) => ({
      ...d,
      assets: upsertAsset(d.assets, { ...a, id: uid() }),
    }))
  }, [])

  const updateAsset = useCallback((a: Asset) => {
    setData((d) => ({ ...d, assets: upsertAsset(d.assets, a) }))
  }, [])

  const removeAsset = useCallback((id: string) => {
    setData((d) => ({ ...d, assets: d.assets.filter((x) => x.id !== id) }))
  }, [])

  const addDebt = useCallback((d: Omit<Debt, 'id'>) => {
    setData((prev) => ({ ...prev, debts: [...prev.debts, { ...d, id: uid() }] }))
  }, [])

  const updateDebt = useCallback((d: Debt) => {
    setData((prev) => ({ ...prev, debts: upsertById(prev.debts, d) }))
  }, [])

  const removeDebt = useCallback((id: string) => {
    setData((prev) => ({ ...prev, debts: prev.debts.filter((x) => x.id !== id) }))
  }, [])

  const addOvertime = useCallback((o: Omit<OvertimeEntry, 'id' | 'month' | 'paid'>) => {
    setData((prev) => ({
      ...prev,
      overtime: [...prev.overtime, { ...o, id: uid(), month: monthFromDate(o.date), paid: false }],
    }))
  }, [])

  const removeOvertime = useCallback((id: string) => {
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
      addOvertime,
      removeOvertime,
      setOvertimePaid,
      setOvertimeSettings,
      updateMarket,
      setMarket,
      setHideNetWorth,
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
      addOvertime,
      removeOvertime,
      setOvertimePaid,
      setOvertimeSettings,
      updateMarket,
      setMarket,
      setHideNetWorth,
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

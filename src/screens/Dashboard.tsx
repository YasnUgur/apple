import { useEffect, useRef, useState } from 'react'
import {
  investmentPortfolioValue,
  netWorth,
  pctChange,
  pendingOvertime,
  prevMonthKey,
  savings,
  sumExpense,
  sumIncome,
  sumInvestment,
  totalAssets,
  totalDebts,
  upcomingPayments,
} from '../calc'
import { monthLabel, shortDate, tl } from '../format'
import { debtLabels } from '../labels'
import { useStore } from '../store'
import { createBackup, parseBackup, todayKey } from '../storage'
import { shareFileNative } from '../nativeShare'
import { backupReminder } from '../backupReminder'
import { biometryLabel, lockStatus, unlock, type LockStatus } from '../appLock'
import type { TabId } from '../types'

export function Dashboard({ onNavigate }: { onNavigate?: (tab: TabId) => void } = {}) {
  const { data, monthKey, setHideNetWorth, replaceData, markBackup, setAppLock } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [lock, setLock] = useState<LockStatus | null>(null)

  useEffect(() => {
    let alive = true
    void lockStatus().then((s) => alive && setLock(s))
    return () => {
      alive = false
    }
  }, [])

  const toggleLock = async () => {
    if (data.appLock) {
      setAppLock(false)
      return
    }
    // Açmadan önce bir kez doğrula: çalıştığından emin ol, başkası açamasın.
    if (await unlock(`${biometryLabel(lock?.biometry ?? 'none')} kilidini açmak için doğrula`)) setAppLock(true)
  }

  const assets = totalAssets(data.assets, data.market)
  const debts = totalDebts(data.debts)
  const net = netWorth(data.assets, data.debts, data.market)
  const upcoming = upcomingPayments(data.debts, todayKey())
  const hide = data.hideNetWorth
  const overtimePending = pendingOvertime(data.overtime)
  const income = sumIncome(data.entries, monthKey)
  const expense = sumExpense(data.entries, monthKey)
  const invest = sumInvestment(data.entries, monthKey)
  const save = savings(data.entries, monthKey)
  const portfolio = investmentPortfolioValue(data.assets, data.market)
  const prev = prevMonthKey(monthKey)
  const savePct = pctChange(save, savings(data.entries, prev))
  const hasData =
    data.entries.length + data.assets.length + data.debts.length + data.overtime.length > 0
  const reminder = backupReminder(data.lastBackupAt, todayKey(), hasData)

  const downloadBackup = async () => {
    setErr('')
    setMsg('')
    const json = createBackup(data)
    const blob = new Blob([json], { type: 'application/json' })
    const name = `tudar-yedek-${todayKey()}.json`

    try {
      if (await shareFileNative(name, json, 'TUDAR yedek')) {
        markBackup()
        setMsg('Yedek paylaşıldı / kaydedildi.')
        return
      }
    } catch (e) {
      // Kullanıcı paylaş menüsünü kapattıysa hata sayılmaz.
      if (!(e instanceof Error && /cancel/i.test(e.message))) {
        setErr('Yedek paylaşılamadı')
      }
      return
    }

    const file = new File([blob], name, { type: 'application/json' })
    const nav = navigator as Navigator & {
      canShare?: (data?: ShareData) => boolean
      share?: (data?: ShareData) => Promise<void>
    }

    if (nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: 'TUDAR yedek' })
        markBackup()
        setMsg('Yedek paylaşıldı / kaydedildi.')
        return
      } catch {
        // kullanıcı iptal ettiyse sessiz geç
      }
    }

    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
    markBackup()
    setMsg('Yedek dosyası indirildi. Dosyalar’a kaydet.')
  }

  const onImportFile = async (file: File | undefined) => {
    setErr('')
    setMsg('')
    if (!file) return
    try {
      const text = await file.text()
      const next = parseBackup(text)
      const ok = window.confirm(
        `Yedek yüklenecek.\n${next.entries.length} kayıt, ${next.assets.length} varlık.\nMevcut verinin üzerine yazılır. Devam?`,
      )
      if (!ok) return
      replaceData(next)
      setMsg('Yedek başarıyla yüklendi.')
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Yedek okunamadı')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <div className="stack install">
      <header className="brand">
        <div>
          <h1>TUDAR</h1>
          <p>{monthLabel(monthKey)}</p>
        </div>
        <button
          className="btn secondary"
          type="button"
          onClick={() => setHideNetWorth(!data.hideNetWorth)}
        >
          {data.hideNetWorth ? 'Net varlığı göster' : 'Net varlığı gizle'}
        </button>
      </header>

      {!hasData && (
        <section className="panel onboarding" aria-labelledby="onboarding-title">
          <h2 id="onboarding-title">Başlarken</h2>
          <p className="sub">Üç adımda finansal tablonu oluştur. Verilerin yalnızca bu cihazda saklanır.</p>
          <ol className="steps">
            <li>
              <div>
                <strong>Varlıklarını ekle</strong>
                <span>Banka, nakit, altın ve döviz</span>
              </div>
              <button className="btn secondary" type="button" onClick={() => onNavigate?.('assets')}>
                Varlık ekle
              </button>
            </li>
            <li>
              <div>
                <strong>Kartlarını ve borçlarını gir</strong>
                <span>Kartla harcadıkça borç kendiliğinden güncellenir</span>
              </div>
              <button className="btn secondary" type="button" onClick={() => onNavigate?.('assets')}>
                Borç ekle
              </button>
            </li>
            <li>
              <div>
                <strong>Bu ayın gelir ve giderlerini yaz</strong>
                <span>Tasarrufun ve net varlığın burada görünür</span>
              </div>
              <button className="btn secondary" type="button" onClick={() => onNavigate?.('monthly')}>
                Kayıt ekle
              </button>
            </li>
          </ol>
        </section>
      )}

      <section className="hero-metric">
        <div className="label">Net varlık</div>
        <div className="value">{hide ? '••••••' : tl(net)}</div>
        <div className="caption">Varlıklar − borçlar</div>
      </section>

      <div className="grid2">
        <div className="metric">
          <div className="label">Toplam varlık</div>
          <div className="value">{hide ? '••••' : tl(assets)}</div>
          <div className="caption">Portföy {hide ? '••••' : tl(portfolio)}</div>
        </div>
        <div className="metric">
          <div className="label">Toplam borç</div>
          <div className={`value ${debts > 0 ? 'neg' : ''}`}>{hide ? '••••' : tl(debts)}</div>
        </div>
        <div className="metric">
          <div className="label">Bu ay gelir</div>
          <div className="value pos">{tl(income)}</div>
        </div>
        <div className="metric">
          <div className="label">Bu ay gider</div>
          <div className="value neg">{tl(expense)}</div>
        </div>
        <div className="metric">
          <div className="label">Bu ay yatırım</div>
          <div className="value">{tl(invest)}</div>
        </div>
        <div className="metric">
          <div className="label">Tasarruf</div>
          <div className={`value ${save >= 0 ? 'pos' : 'neg'}`}>{tl(save)}</div>
        </div>
        {overtimePending > 0 && (
          <div className="metric" style={{ gridColumn: '1 / -1' }}>
            <div className="label">Bekleyen fazla mesai</div>
            <div className="value">{hide ? '••••' : tl(overtimePending)}</div>
            <div className="caption">Ödenene kadar gelire ve net varlığa eklenmez.</div>
          </div>
        )}
      </div>

      {upcoming.length > 0 && (
        <section className="panel">
          <h2>Yaklaşan ödemeler</h2>
          <div className="list">
            {upcoming.map((d) => (
              <div className="row" key={d.id}>
                <div>
                  <div className="title">{d.name}</div>
                  <div className="meta">
                    {debtLabels[d.type]} · son ödeme {shortDate(d.dueDate)}
                  </div>
                </div>
                <strong>{hide ? '••••' : tl(d.amount)}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {savePct !== null && (
        <div className="insight">
          Bu ay geçen aya göre{' '}
          {savePct >= 0
            ? `%${Math.abs(savePct).toFixed(0)} daha fazla tasarruf ettin.`
            : `%${Math.abs(savePct).toFixed(0)} daha az tasarruf ettin.`}
        </div>
      )}

      <section className="panel">
        <h2>Yedek</h2>
        <p className="sub">
          Veriler telefonda tutulur. Ara sıra yedek al; silinirse geri yükle.
          {data.lastBackupAt ? ` Son yedek: ${shortDate(data.lastBackupAt)}.` : ''}
        </p>
        {reminder && (
          <div className="insight" role="status">
            {reminder.kind === 'never'
              ? 'Henüz hiç yedek almadın. Telefonun kaybolursa ya da değişirse verilerin yedeksiz kalır.'
              : `Son yedeğin ${reminder.days} gün önce. Yeni bir yedek almanı öneririz.`}
          </div>
        )}
        <div className="btn-row">
          <button className="btn" type="button" onClick={downloadBackup}>
            Yedek al
          </button>
          <button className="btn secondary" type="button" onClick={() => fileRef.current?.click()}>
            Yedekten yükle
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => onImportFile(e.target.files?.[0])}
        />
        {msg && <p className="empty" style={{ color: 'var(--positive)' }}>{msg}</p>}
        {err && <div className="insight">{err}</div>}
      </section>

      {(lock?.available || data.appLock) && (
        <section className="panel">
          <h2>Güvenlik</h2>
          <p className="sub">
            Açılışta ve uygulamaya geri dönünce {biometryLabel(lock?.biometry ?? 'none')} iste. Tanınmazsan
            cihaz şifrenle açabilirsin.
          </p>
          <button className="btn secondary" type="button" aria-pressed={data.appLock} onClick={() => void toggleLock()}>
            {data.appLock
              ? `${biometryLabel(lock?.biometry ?? 'none')} kilidini kapat`
              : `${biometryLabel(lock?.biometry ?? 'none')} kilidini aç`}
          </button>
        </section>
      )}
    </div>
  )
}

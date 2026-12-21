import { useEffect, useMemo, useState } from 'react'
import { hourlyRateFromSalary, overtimeAmount, overtimeSummary, pendingOvertime } from '../calc'
import { num, parseAmount, shortDate, tl, toInputValue } from '../format'
import { useStore } from '../store'
import { monthFromDate, todayKey, uid } from '../storage'
import type { OvertimeRate } from '../types'

export function Overtime() {
  const { data, monthKey, setMonthKey, addOvertime, removeOvertime, setOvertimePaid } = useStore()
  const settings = data.overtimeSettings
  const [date, setDate] = useState(todayKey)
  const [hours, setHours] = useState('')
  const [rateId, setRateId] = useState(settings.rates[0]?.id ?? '')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [showSettings, setShowSettings] = useState(settings.hourlyRate <= 0)

  useEffect(() => {
    if (!settings.rates.some((r) => r.id === rateId)) setRateId(settings.rates[0]?.id ?? '')
  }, [settings.rates, rateId])

  useEffect(() => {
    setDate((d) => (d.startsWith(monthKey) ? d : `${monthKey}-01`))
  }, [monthKey])

  const rate = settings.rates.find((r) => r.id === rateId)
  const h = parseAmount(hours)
  const preview =
    rate && h > 0 ? overtimeAmount({ hours: h, hourlyRate: settings.hourlyRate, multiplier: rate.multiplier }) : 0
  const summary = overtimeSummary(data.overtime, monthKey)
  const pending = pendingOvertime(data.overtime)

  const list = useMemo(
    () => data.overtime.filter((o) => o.month === monthKey).sort((a, b) => b.date.localeCompare(a.date)),
    [data.overtime, monthKey],
  )
  const unpaidIds = list.filter((o) => !o.paid).map((o) => o.id)

  const submit = () => {
    if (settings.hourlyRate <= 0) {
      setError('Önce ayarlardan saat ücretini gir.')
      setShowSettings(true)
      return
    }
    if (!Number.isFinite(h) || h <= 0 || h > 24) {
      setError('Saat 0 ile 24 arasında olmalı (ör. 2,5).')
      return
    }
    if (!rate) {
      setError('Bir mesai türü seç.')
      return
    }
    addOvertime({
      date,
      hours: h,
      rateName: rate.name,
      multiplier: rate.multiplier,
      hourlyRate: settings.hourlyRate,
      note: note.trim(),
    })
    setHours('')
    setNote('')
    setError('')
  }

  return (
    <div className="stack install">
      <header className="brand">
        <div>
          <h1>Fazla Mesai</h1>
          <p>Saatlerini gir, beklenen alacağını gör.</p>
        </div>
        <button className="btn secondary" type="button" onClick={() => setShowSettings((v) => !v)}>
          {showSettings ? 'Ayarları kapat' : 'Ayarlar'}
        </button>
      </header>

      {showSettings && <OvertimeSettingsPanel />}

      <div className="field">
        <label htmlFor="ot-month">Ay</label>
        <input
          id="ot-month"
          type="month"
          value={monthKey}
          onChange={(e) => e.target.value && setMonthKey(e.target.value)}
        />
      </div>

      <div className="grid2">
        <div className="metric">
          <div className="label">Bu ay saat</div>
          <div className="value">{num(summary.hours)} sa</div>
        </div>
        <div className="metric">
          <div className="label">Bu ay tutar</div>
          <div className="value">{tl(summary.amount, true)}</div>
          <div className="caption">Ödenen {tl(summary.paid, true)}</div>
        </div>
        <div className="metric" style={{ gridColumn: '1 / -1' }}>
          <div className="label">Bekleyen alacak (tüm aylar)</div>
          <div className="value pos">{tl(pending, true)}</div>
          <div className="caption">Ödenene kadar gelire eklenmez.</div>
        </div>
      </div>

      <section className="panel">
        <h2>Mesai ekle</h2>
        <div className="stack">
          <div className="field">
            <label htmlFor="ot-date">Tarih</label>
            <input
              id="ot-date"
              type="date"
              value={date}
              onChange={(e) => {
                if (!e.target.value) return
                setDate(e.target.value)
                setMonthKey(monthFromDate(e.target.value))
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="ot-hours">Saat</label>
            <input
              id="ot-hours"
              inputMode="decimal"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="Örn. 2,5"
            />
          </div>
          <div className="field">
            <label htmlFor="ot-rate">Tür</label>
            <select id="ot-rate" value={rateId} onChange={(e) => setRateId(e.target.value)}>
              {settings.rates.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {num(r.multiplier)} kat
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="ot-note">Not (opsiyonel)</label>
            <input id="ot-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Örn. sayım" />
          </div>
          <div className="metric">
            <div className="label">Tahmini tutar</div>
            <div className="value">{tl(preview, true)}</div>
            <div className="caption">
              {settings.hourlyRate > 0
                ? `Saat ücreti ${tl(settings.hourlyRate, true)} × ${rate ? num(rate.multiplier) : '–'} kat`
                : 'Saat ücreti girilmedi'}
            </div>
          </div>
          <button className="btn" type="button" onClick={submit}>
            Mesai ekle
          </button>
          {error && (
            <p className="neg-text" role="alert">
              {error}
            </p>
          )}
        </div>
      </section>

      <section className="panel">
        <h2>Bu ayın kayıtları</h2>
        {list.length === 0 ? (
          <p className="empty">Kayıt yok.</p>
        ) : (
          <>
            {unpaidIds.length > 0 && (
              <button className="btn secondary" type="button" onClick={() => setOvertimePaid(unpaidIds, true)}>
                Bu ayın tümü ödendi
              </button>
            )}
            <div className="list">
              {list.map((o) => (
                <div className="row" key={o.id}>
                  <div>
                    <div className="title">
                      {num(o.hours)} sa · {o.rateName}
                    </div>
                    <div className="meta">
                      {shortDate(o.date)} · {num(o.multiplier)} kat · {tl(o.hourlyRate, true)}/sa
                      {o.note ? ` · ${o.note}` : ''}
                    </div>
                  </div>
                  <div className="row-side">
                    <strong>{tl(overtimeAmount(o), true)}</strong>
                    <div className={o.paid ? 'caption' : 'caption neg-text'}>{o.paid ? 'Ödendi' : 'Bekliyor'}</div>
                    <div className="row-actions">
                      <button className="btn ghost" type="button" onClick={() => setOvertimePaid([o.id], !o.paid)}>
                        {o.paid ? 'Geri al' : 'Ödendi'}
                      </button>
                      <button
                        className="btn ghost"
                        type="button"
                        onClick={() =>
                          window.confirm(`${shortDate(o.date)} · ${num(o.hours)} saat silinsin mi?`) &&
                          removeOvertime(o.id)
                        }
                      >
                        Sil
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        <p className="sub">
          Fazla mesai genelde sonraki maaşla ödenir. Maaşını Aylık ekranında gelir olarak girdiğinde mesai
          zaten içindedir; burada yalnızca &quot;Ödendi&quot; işaretle, ayrıca gelir ekleme.
        </p>
      </section>
    </div>
  )
}

function OvertimeSettingsPanel() {
  const { data, setOvertimeSettings } = useStore()
  const settings = data.overtimeSettings
  const [hourly, setHourly] = useState(settings.hourlyRate ? toInputValue(settings.hourlyRate) : '')
  const [salary, setSalary] = useState('')
  const [monthlyHours, setMonthlyHours] = useState(toInputValue(settings.monthlyHours))
  const [rates, setRates] = useState<{ id: string; name: string; multiplier: string }[]>(() =>
    settings.rates.map((r) => ({ ...r, multiplier: toInputValue(r.multiplier) })),
  )
  const [msg, setMsg] = useState('')

  const calcFromSalary = () => {
    const rate = hourlyRateFromSalary(parseAmount(salary), parseAmount(monthlyHours))
    if (rate > 0) {
      setHourly(toInputValue(rate))
      setMsg('')
    } else setMsg('Maaş ve aylık saat geçerli olmalı.')
  }

  const save = () => {
    const hourlyRate = parseAmount(hourly)
    const mh = parseAmount(monthlyHours)
    if (!(hourlyRate > 0)) return setMsg('Saat ücreti 0’dan büyük olmalı.')
    if (!(mh > 0)) return setMsg('Aylık saat 0’dan büyük olmalı.')
    const parsed: OvertimeRate[] = []
    for (const r of rates) {
      const m = parseAmount(r.multiplier)
      if (!r.name.trim()) return setMsg('Her türün bir adı olmalı.')
      if (!(m > 0) || m > 10) return setMsg(`"${r.name}" için çarpan 0 ile 10 arasında olmalı (ör. 1,5).`)
      parsed.push({ id: r.id, name: r.name.trim(), multiplier: m })
    }
    if (!parsed.length) return setMsg('En az bir mesai türü olmalı.')
    setOvertimeSettings({ hourlyRate, monthlyHours: mh, rates: parsed })
    setMsg('Kaydedildi. Yeni ayarlar yalnızca bundan sonraki kayıtlara uygulanır.')
  }

  return (
    <section className="panel" aria-label="Fazla mesai ayarları">
      <h2>Ayarlar</h2>
      <p className="sub">Çarpanlar firmadan firmaya değişir; kendi bordrona göre düzenle.</p>
      <div className="stack">
        <div className="field">
          <label htmlFor="ot-hourly">Normal saat ücreti (TL)</label>
          <input
            id="ot-hourly"
            inputMode="decimal"
            value={hourly}
            onChange={(e) => setHourly(e.target.value)}
            placeholder="Örn. 250"
          />
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="ot-salary">Aylık brüt maaş</label>
            <input
              id="ot-salary"
              inputMode="decimal"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="Opsiyonel"
            />
          </div>
          <div className="field">
            <label htmlFor="ot-mh">Aylık saat</label>
            <input
              id="ot-mh"
              inputMode="decimal"
              value={monthlyHours}
              onChange={(e) => setMonthlyHours(e.target.value)}
            />
          </div>
        </div>
        <button className="btn ghost" type="button" onClick={calcFromSalary}>
          Saat ücretini maaştan hesapla
        </button>

        <h3>Mesai türleri ve çarpanlar</h3>
        {rates.map((r, i) => (
          <div className="rate-row" key={r.id}>
            <div className="field">
              <label htmlFor={`ot-rn-${r.id}`}>Tür adı</label>
              <input
                id={`ot-rn-${r.id}`}
                value={r.name}
                onChange={(e) => setRates((rs) => rs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
              />
            </div>
            <div className="field">
              <label htmlFor={`ot-rm-${r.id}`}>Çarpan (kat)</label>
              <input
                id={`ot-rm-${r.id}`}
                inputMode="decimal"
                value={r.multiplier}
                onChange={(e) =>
                  setRates((rs) => rs.map((x, j) => (j === i ? { ...x, multiplier: e.target.value } : x)))
                }
              />
            </div>
            <button
              className="btn ghost"
              type="button"
              aria-label={`${r.name || 'Bu'} türünü kaldır`}
              onClick={() => setRates((rs) => rs.filter((_, j) => j !== i))}
            >
              Sil
            </button>
          </div>
        ))}
        <button
          className="btn ghost"
          type="button"
          onClick={() => setRates((rs) => [...rs, { id: uid(), name: '', multiplier: '1,5' }])}
        >
          Tür ekle
        </button>
        <button className="btn" type="button" onClick={save}>
          Ayarları kaydet
        </button>
        {msg && <p role="status">{msg}</p>}
      </div>
    </section>
  )
}

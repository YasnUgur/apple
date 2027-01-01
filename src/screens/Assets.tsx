import { useState } from 'react'
import { assetValueTl, totalDebts } from '../calc'
import { num, parseAmount, shortDate, tl, toInputValue } from '../format'
import { assetLabels, assetUnits, debtLabels } from '../labels'
import { useStore } from '../store'
import type { AssetType, Debt, DebtType } from '../types'

const types = Object.keys(assetLabels) as AssetType[]
const debtTypes = Object.keys(debtLabels) as DebtType[]

export function Assets() {
  const { data, addAsset, removeAsset } = useStore()
  const [type, setType] = useState<AssetType>('banka')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')

  const submit = () => {
    const n = parseAmount(amount)
    if (!name.trim() || !Number.isFinite(n) || n <= 0) return
    addAsset({ type, name: name.trim(), amount: n })
    setName('')
    setAmount('')
  }

  return (
    <div className="stack install">
      <header className="brand">
        <div>
          <h1>Varlıklar</h1>
          <p>Gram, çeyrek, yarım, tam altın dahil.</p>
        </div>
      </header>

      <section className="panel">
        <h2>Varlık ekle</h2>
        <p className="sub">Adet/gram veya TL olarak gir.</p>
        <div className="stack">
          <div className="field">
            <label>Tür</label>
            <select value={type} onChange={(e) => setType(e.target.value as AssetType)}>
              {types.map((t) => (
                <option key={t} value={t}>
                  {assetLabels[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Ad</label>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. 3 çeyrek" />
          </div>
          <div className="field">
            <label>Miktar ({assetUnits[type]})</label>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
          </div>
          <button className="btn" type="button" onClick={submit}>
            Ekle
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Listem</h2>
        <p className="sub">Piyasa fiyatlarıyla değerlenir.</p>
        {data.assets.length === 0 ? (
          <p className="empty">Henüz varlık yok.</p>
        ) : (
          <div className="list">
            {data.assets.map((a) => (
              <div className="row" key={a.id}>
                <div>
                  <div className="title">{a.name}</div>
                  <div className="meta">
                    {assetLabels[a.type]} · {num(a.amount)} {assetUnits[a.type]}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{tl(assetValueTl(a, data.market))}</strong>
                  <div>
                    <button
                      className="btn ghost"
                      type="button"
                      onClick={() => window.confirm(`"${a.name}" silinsin mi?`) && removeAsset(a.id)}
                    >
                      Sil
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Debts />
    </div>
  )
}

function Debts() {
  const { data, addDebt, updateDebt, removeDebt, payDebt } = useStore()
  const [payingId, setPayingId] = useState<string | null>(null)
  const [payAmount, setPayAmount] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [type, setType] = useState<DebtType>('kredi_karti')
  const [name, setName] = useState('')
  const [amount, setAmount] = useState('')
  const [dueDate, setDueDate] = useState('')

  const reset = () => {
    setEditingId(null)
    setType('kredi_karti')
    setName('')
    setAmount('')
    setDueDate('')
  }

  const startEdit = (d: Debt) => {
    setEditingId(d.id)
    setType(d.type)
    setName(d.name)
    setAmount(toInputValue(d.amount))
    setDueDate(d.dueDate ?? '')
  }

  const submitPayment = (d: Debt) => {
    const n = parseAmount(payAmount)
    if (!Number.isFinite(n) || n <= 0) return
    payDebt(d.id, n)
    setPayingId(null)
    setPayAmount('')
  }

  const submit = () => {
    const n = parseAmount(amount)
    if (!name.trim() || !Number.isFinite(n) || n < 0) return
    const debt = { type, name: name.trim(), amount: n, ...(dueDate ? { dueDate } : {}) }
    if (editingId) updateDebt({ id: editingId, ...debt })
    else addDebt(debt)
    reset()
  }

  return (
    <>
      <section className="panel">
        <h2>{editingId ? 'Borcu güncelle' : 'Borç ekle'}</h2>
        <p className="sub">
          Kredi kartı, kredi veya taksit borcunun kalan tutarını gir. Kartla yaptığın giderler kart
          borcuna kendiliğinden eklenir; ödeme yapınca "Ödeme yap" ile düş. Ödeme gider olarak yazılmaz.
        </p>
        <div className="stack">
          <div className="field">
            <label>Tür</label>
            <select value={type} onChange={(e) => setType(e.target.value as DebtType)}>
              {debtTypes.map((t) => (
                <option key={t} value={t}>
                  {debtLabels[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Ad</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn. Bonus kart"
            />
          </div>
          <div className="field">
            <label>Kalan borç (TL)</label>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
            />
          </div>
          <div className="field">
            <label>Son ödeme tarihi (opsiyonel)</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <div className="btn-row">
            <button className="btn" type="button" onClick={submit}>
              {editingId ? 'Kaydet' : 'Borç ekle'}
            </button>
            {editingId && (
              <button className="btn secondary" type="button" onClick={reset}>
                Vazgeç
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="panel">
        <h2>Borçlarım</h2>
        <p className="sub">Toplam: {tl(totalDebts(data.debts))}</p>
        {data.debts.length === 0 ? (
          <p className="empty">Henüz borç yok.</p>
        ) : (
          <div className="list">
            {data.debts.map((d) => (
              <div className="row-wrap debt-card" key={d.id}>
              <div className="debt-head">
                <div>
                  <div className="title">{d.name}</div>
                  <div className="meta">
                    {debtLabels[d.type]}
                    {d.dueDate ? ` · son ödeme ${shortDate(d.dueDate)}` : ''}
                  </div>
                </div>
                <strong className="neg-text">{tl(d.amount)}</strong>
              </div>
              <div className="row-actions">
                {d.amount > 0 && (
                  <button
                    className="btn ghost"
                    type="button"
                    onClick={() => {
                      setPayingId(payingId === d.id ? null : d.id)
                      setPayAmount('')
                    }}
                  >
                    Ödeme yap
                  </button>
                )}
                <button className="btn ghost" type="button" onClick={() => startEdit(d)}>
                  Düzenle
                </button>
                <button
                  className="btn ghost"
                  type="button"
                  onClick={() => {
                    if (!window.confirm(`"${d.name}" silinsin mi?`)) return
                    if (editingId === d.id) reset()
                    if (payingId === d.id) setPayingId(null)
                    removeDebt(d.id)
                  }}
                >
                  Sil
                </button>
              </div>
              {payingId === d.id && (
                <div className="pay-form" role="group" aria-label={`${d.name} ödemesi`}>
                  <div className="field">
                    <label htmlFor={`pay-${d.id}`}>Ödenen tutar (TL)</label>
                    <input
                      id={`pay-${d.id}`}
                      inputMode="decimal"
                      value={payAmount}
                      onChange={(e) => setPayAmount(e.target.value)}
                      placeholder={toInputValue(d.amount)}
                    />
                  </div>
                  <div className="btn-row">
                    <button className="btn" type="button" onClick={() => submitPayment(d)}>
                      Borçtan düş
                    </button>
                    <button className="btn secondary" type="button" onClick={() => setPayAmount(toInputValue(d.amount))}>
                      Tamamı
                    </button>
                  </div>
                  <p className="hint">Ödeme gider olarak yazılmaz; harcamalar zaten gider olarak kayıtlı.</p>
                </div>
              )}
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  )
}

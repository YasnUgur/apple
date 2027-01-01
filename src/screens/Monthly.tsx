import { useEffect, useMemo, useState } from 'react'
import {
  savings,
  sumExpense,
  sumIncome,
  sumInvestment,
} from '../calc'
import { parseAmount, shortDate, tl } from '../format'
import {
  categoriesFor,
  currencyLabels,
  currencyUnits,
  entryMeta,
  goldLabels,
  goldUnits,
  kindLabels,
} from '../labels'
import { useStore } from '../store'
import { monthFromDate, todayKey } from '../storage'
import { cardDebts, roundTl } from '../entryEffects'
import type { CurrencyType, EntryKind, GoldType } from '../types'

const goldTypes = Object.keys(goldLabels) as GoldType[]
const currencyTypes = Object.keys(currencyLabels) as CurrencyType[]

export function Monthly() {
  const { data, monthKey, setMonthKey, addEntry, removeEntry } = useStore()
  const [kind, setKind] = useState<EntryKind>('income')
  const [category, setCategory] = useState<string>(categoriesFor('income')[0])
  const [goldType, setGoldType] = useState<GoldType>('ceyrek')
  const [currency, setCurrency] = useState<CurrencyType>('usd')
  const [quantity, setQuantity] = useState('1')
  const [unitPrice, setUnitPrice] = useState('')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [date, setDate] = useState(todayKey)
  /** Giderin ödendiği kart; boşsa nakit / banka. */
  const [payCard, setPayCard] = useState('')

  // Ay değişince seçili günü o aya taşı; gün o ayda yoksa ayın son gününe çek.
  useEffect(() => {
    setDate((d) => (d.startsWith(monthKey) ? d : moveDateToMonth(d, monthKey)))
  }, [monthKey])

  const cats = categoriesFor(kind)
  const isGoldInvest = kind === 'investment' && category === 'Altın'
  const isFxInvest = kind === 'investment' && category === 'Döviz'
  const isUnitInvest = isGoldInvest || isFxInvest
  const isCardExpense = kind === 'expense' && category === 'Kredi kartı'
  const cards = cardDebts(data.debts)
  const cardId = kind === 'expense' && cards.some((c) => c.id === payCard) ? payCard : ''
  const cardName = (id?: string) => data.debts.find((d) => d.id === id)?.name
  const qty = parseAmount(quantity) || 0
  const price = parseAmount(unitPrice) || 0
  const unitTotal = qty > 0 && price > 0 ? roundTl(qty * price) : 0

  const list = useMemo(
    () =>
      data.entries
        .filter((e) => e.month === monthKey && e.kind === kind)
        .sort((a, b) => (b.date || b.createdAt).localeCompare(a.date || a.createdAt)),
    [data.entries, monthKey, kind],
  )

  const switchKind = (k: EntryKind) => {
    setKind(k)
    setCategory(categoriesFor(k)[0])
  }

  const onDateChange = (value: string) => {
    if (!value) return
    setDate(value)
    setMonthKey(monthFromDate(value))
  }

  const submit = () => {
    const entryDate = date || todayKey()
    const entryMonth = monthFromDate(entryDate)

    if (isUnitInvest) {
      if (qty <= 0 || price <= 0) return
      addEntry({
        month: entryMonth,
        date: entryDate,
        kind: 'investment',
        category: isGoldInvest ? goldLabels[goldType] : 'Döviz',
        amount: unitTotal,
        note: note.trim(),
        ...(isGoldInvest ? { goldType } : { currency }),
        quantity: qty,
        unitPrice: price,
      })
      setQuantity(isGoldInvest ? '1' : '')
      setUnitPrice('')
      setNote('')
      return
    }

    const n = parseAmount(amount)
    if (!Number.isFinite(n) || n <= 0) return
    addEntry({
      month: entryMonth,
      date: entryDate,
      kind,
      category,
      amount: n,
      note: note.trim(),
      ...(cardId ? { debtId: cardId } : {}),
    })
    setAmount('')
    setNote('')
  }

  return (
    <div className="stack install">
      <header className="brand">
        <div>
          <h1>Aylık Finans</h1>
          <p>Gelir, gider ve yatırımı tarihleriyle tut.</p>
        </div>
      </header>

      <div className="field">
        <label>Ay</label>
        <input
          type="month"
          value={monthKey}
          onChange={(e) => e.target.value && setMonthKey(e.target.value)}
        />
      </div>

      <div className="grid2">
        <div className="metric">
          <div className="label">Gelir</div>
          <div className="value pos">{tl(sumIncome(data.entries, monthKey))}</div>
        </div>
        <div className="metric">
          <div className="label">Gider</div>
          <div className="value neg">{tl(sumExpense(data.entries, monthKey))}</div>
        </div>
        <div className="metric">
          <div className="label">Yatırım</div>
          <div className="value">{tl(sumInvestment(data.entries, monthKey))}</div>
        </div>
        <div className="metric">
          <div className="label">Tasarruf</div>
          <div className={`value ${savings(data.entries, monthKey) >= 0 ? 'pos' : 'neg'}`}>
            {tl(savings(data.entries, monthKey))}
          </div>
        </div>
      </div>

      <div className="seg">
        {(Object.keys(kindLabels) as EntryKind[]).map((k) => (
          <button
            key={k}
            type="button"
            className={kind === k ? 'active' : undefined}
            onClick={() => switchKind(k)}
          >
            {kindLabels[k]}
          </button>
        ))}
      </div>

      <section className="panel">
        <h2>{kindLabels[kind]} ekle</h2>
        <p className="sub">
          {isGoldInvest
            ? 'Tarih, altın türü, adet ve alış fiyatını gir.'
            : isFxInvest
              ? 'Tarih, para birimi, miktar ve alış kurunu gir. Varlıklarına eklenir.'
              : 'Tarih ve tutarla tek kayıt ekle.'}
        </p>
        {isCardExpense && (
          <div className="insight" role="note">
            Kartla yaptığın harcamaları ya burada toplam olarak ya da kendi kategorilerinde gir;
            ikisini birden girme. Kart ekstresi ödemesi gider değildir: Varlık › Borçlar bölümünde
            "Ödeme yap" ile borçtan düş.
          </div>
        )}
        <div className="stack">
          <div className="field">
            <label>Tarih</label>
            <input type="date" value={date} onChange={(e) => onDateChange(e.target.value)} />
          </div>

          <div className="field">
            <label htmlFor="entry-category">Kategori</label>
            <select id="entry-category" value={category} onChange={(e) => setCategory(e.target.value)}>
              {cats.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          {isUnitInvest ? (
            <>
              {isGoldInvest ? (
                <div className="field">
                  <label>Altın türü</label>
                  <select
                    value={goldType}
                    onChange={(e) => setGoldType(e.target.value as GoldType)}
                  >
                    {goldTypes.map((t) => (
                      <option key={t} value={t}>
                        {goldLabels[t]}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="field">
                  <label htmlFor="fx-currency">Para birimi</label>
                  <select
                    id="fx-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value as CurrencyType)}
                  >
                    {currencyTypes.map((t) => (
                      <option key={t} value={t}>
                        {currencyLabels[t]}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="field">
                <label htmlFor="unit-qty">
                  Miktar ({isGoldInvest ? goldUnits[goldType] : currencyUnits[currency]})
                </label>
                <input
                  id="unit-qty"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder={isGoldInvest ? '1' : '100'}
                />
              </div>
              <div className="field">
                <label htmlFor="unit-price">
                  {isGoldInvest ? 'Alış fiyatı / birim (TL)' : 'Alış kuru (TL)'}
                </label>
                <input
                  id="unit-price"
                  inputMode="decimal"
                  value={unitPrice}
                  onChange={(e) => setUnitPrice(e.target.value)}
                  placeholder={
                    isGoldInvest
                      ? 'Örn. 10.900'
                      : `Örn. ${(currency === 'usd' ? data.market.usd : data.market.eur).toLocaleString('tr-TR')}`
                  }
                />
              </div>
              <div className="metric">
                <div className="label">Toplam tutar</div>
                <div className="value">{tl(unitTotal)}</div>
              </div>
            </>
          ) : (
            <div className="field">
              <label>Tutar (TL)</label>
              <input
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
              />
            </div>
          )}

          {kind === 'expense' && cards.length > 0 && (
            <div className="field">
              <label htmlFor="pay-method">Ödeme yöntemi</label>
              <select id="pay-method" value={cardId} onChange={(e) => setPayCard(e.target.value)}>
                <option value="">Nakit / banka</option>
                {cards.map((c) => (
                  <option key={c.id} value={c.id}>
                    Kart: {c.name}
                  </option>
                ))}
              </select>
              {cardId && <p className="hint">Harcama gider olarak yazılır ve kart borcuna eklenir.</p>}
            </div>
          )}

          <div className="field">
            <label>Not (opsiyonel)</label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Örn. kuyumcu / banka"
            />
          </div>
          <button className="btn" type="button" onClick={submit}>
            {kindLabels[kind]} ekle
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Bu ay · {kindLabels[kind]}</h2>
        {list.length === 0 ? (
          <p className="empty">Kayıt yok.</p>
        ) : (
          <div className="list">
            {list.map((e) => (
              <div className="row" key={e.id}>
                <div>
                  <div className="title">{e.category}</div>
                  <div className="meta">
                    {shortDate(e.date || e.createdAt)}
                    {entryMeta(e) !== '—' ? ` · ${entryMeta(e)}` : e.note ? ` · ${e.note}` : ''}
                    {e.debtId ? ` · kart: ${cardName(e.debtId) ?? 'silinmiş kart'}` : ''}
                  </div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <strong>{tl(e.amount)}</strong>
                  <div>
                    <button
                      className="btn ghost"
                      type="button"
                      onClick={() =>
                        window.confirm(`${e.category} · ${tl(e.amount)} silinsin mi?`) &&
                        removeEntry(e.id)
                      }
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
    </div>
  )
}

function moveDateToMonth(date: string, monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  const day = Math.min(Number(date.slice(8)) || 1, lastDay)
  return `${monthKey}-${String(day).padStart(2, '0')}`
}

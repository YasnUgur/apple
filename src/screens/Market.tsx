import { useState } from 'react'
import { fetchMarketRates, mergeMarket, priceKeys, type PriceKey } from '../marketApi'
import { num, parseAmount, tl, toInputValue } from '../format'
import { useStore } from '../store'
import { assetValueTl } from '../calc'

export function Market() {
  const { data, updateMarket, setMarket } = useStore()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [manualMsg, setManualMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [altin, setAltin] = useState(toInputValue(data.market.altinGram))
  const [ceyrek, setCeyrek] = useState(toInputValue(data.market.ceyrek))
  const [yarim, setYarim] = useState(toInputValue(data.market.yarim))
  const [tam, setTam] = useState(toInputValue(data.market.tam))
  const [usd, setUsd] = useState(toInputValue(data.market.usd))
  const [eur, setEur] = useState(toInputValue(data.market.eur))

  const syncFields = (m: typeof data.market) => {
    setAltin(toInputValue(m.altinGram))
    setCeyrek(toInputValue(m.ceyrek))
    setYarim(toInputValue(m.yarim))
    setTam(toInputValue(m.tam))
    setUsd(toInputValue(m.usd))
    setEur(toInputValue(m.eur))
  }

  const refresh = async () => {
    setLoading(true)
    setError('')
    setNotice('')
    try {
      const quotes = await fetchMarketRates()
      const { market, missing } = mergeMarket(data.market, quotes)
      setMarket(market)
      syncFields(market)
      if (missing.length > 0) {
        setNotice('Bazı fiyatlar alınamadı; bu fiyatlar için önceki değerler korundu.')
      }
    } catch {
      setError('Güncel kurlar alınamadı. İnternet bağlantını kontrol et.')
    } finally {
      setLoading(false)
    }
  }

  const saveManual = () => {
    setManualMsg(null)
    const typed: Record<PriceKey, string> = { altinGram: altin, ceyrek, yarim, tam, usd, eur }
    const next: Partial<Record<PriceKey, number>> = {}
    const invalid: PriceKey[] = []
    for (const k of priceKeys) {
      const n = parseAmount(typed[k])
      if (Number.isFinite(n) && n > 0) next[k] = n
      else invalid.push(k)
    }
    if (invalid.length > 0) {
      setManualMsg({ ok: false, text: 'Geçersiz fiyat var; 0 veya boş fiyat kaydedilmez.' })
      return
    }
    updateMarket(next)
    setManualMsg({ ok: true, text: 'Fiyatlar kaydedildi.' })
  }

  const priced = data.assets.filter((a) =>
    ['altin', 'ceyrek', 'yarim', 'tam', 'usd', 'eur', 'hisse', 'fon'].includes(a.type),
  )

  const updated = data.market.updatedAt
    ? new Date(data.market.updatedAt).toLocaleString('tr-TR')
    : '—'

  return (
    <div className="stack install">
      <header className="brand">
        <div>
          <h1>Piyasa</h1>
          <p>Güncel kur ve altın fiyatları.</p>
        </div>
      </header>

      <button className="btn" type="button" onClick={refresh} disabled={loading}>
        {loading ? 'Güncelleniyor…' : 'Güncel kurları çek'}
      </button>
      {error && <div className="insight">{error}</div>}
      {notice && <p className="empty">{notice}</p>}
      <p className="empty">Son güncelleme: {updated}</p>

      <div className="grid2">
        <div className="metric">
          <div className="label">Gram altın</div>
          <div className="value">{tl(data.market.altinGram, true)}</div>
        </div>
        <div className="metric">
          <div className="label">Çeyrek</div>
          <div className="value">{tl(data.market.ceyrek, true)}</div>
        </div>
        <div className="metric">
          <div className="label">Yarım</div>
          <div className="value">{tl(data.market.yarim, true)}</div>
        </div>
        <div className="metric">
          <div className="label">Tam</div>
          <div className="value">{tl(data.market.tam, true)}</div>
        </div>
        <div className="metric">
          <div className="label">USD</div>
          <div className="value">{num(data.market.usd)}</div>
        </div>
        <div className="metric">
          <div className="label">EUR</div>
          <div className="value">{num(data.market.eur)}</div>
        </div>
      </div>

      <section className="panel">
        <h2>Elle düzelt</h2>
        <p className="sub">İstersen fiyatları kendin değiştir.</p>
        <div className="stack">
          <div className="field">
            <label>Gram altın (TL)</label>
            <input inputMode="decimal" value={altin} onChange={(e) => setAltin(e.target.value)} />
          </div>
          <div className="field">
            <label>Çeyrek altın (TL)</label>
            <input inputMode="decimal" value={ceyrek} onChange={(e) => setCeyrek(e.target.value)} />
          </div>
          <div className="field">
            <label>Yarım altın (TL)</label>
            <input inputMode="decimal" value={yarim} onChange={(e) => setYarim(e.target.value)} />
          </div>
          <div className="field">
            <label>Tam altın (TL)</label>
            <input inputMode="decimal" value={tam} onChange={(e) => setTam(e.target.value)} />
          </div>
          <div className="field">
            <label>USD / TL</label>
            <input inputMode="decimal" value={usd} onChange={(e) => setUsd(e.target.value)} />
          </div>
          <div className="field">
            <label>EUR / TL</label>
            <input inputMode="decimal" value={eur} onChange={(e) => setEur(e.target.value)} />
          </div>
          <button className="btn secondary" type="button" onClick={saveManual}>
            Elle kaydet
          </button>
          {manualMsg &&
            (manualMsg.ok ? (
              <p className="empty">{manualMsg.text}</p>
            ) : (
              <div className="insight">{manualMsg.text}</div>
            ))}
        </div>
      </section>

      <section className="panel">
        <h2>Portföyün × piyasa</h2>
        <p className="sub">Sahip olduğun miktar × güncel fiyat.</p>
        {priced.length === 0 ? (
          <p className="empty">Piyasa varlıkların yok. Varlıklar ekranından ekle.</p>
        ) : (
          <div className="list">
            {priced.map((a) => (
              <div className="row" key={a.id}>
                <div>
                  <div className="title">{a.name}</div>
                  <div className="meta">
                    {a.type === 'altin'
                      ? `${num(a.amount)} gr`
                      : a.type === 'ceyrek'
                        ? `${num(a.amount)} çeyrek`
                        : a.type === 'yarim'
                          ? `${num(a.amount)} yarım`
                          : a.type === 'tam'
                            ? `${num(a.amount)} tam`
                            : a.type === 'usd'
                              ? `${num(a.amount)} USD`
                              : a.type === 'eur'
                                ? `${num(a.amount)} EUR`
                                : tl(a.amount)}
                  </div>
                </div>
                <strong>{tl(assetValueTl(a, data.market))}</strong>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import App from './App'
import { tl } from './format'

const stored = () => JSON.parse(localStorage.getItem('apple-finans-v1') ?? '{}')
const section = (heading: string) =>
  screen.getByRole('heading', { name: heading }).closest('section') as HTMLElement

describe('uygulama akışları', () => {
  it('ilk açılışta "%0 daha fazla tasarruf" gibi anlamsız bir karşılaştırma göstermez', () => {
    render(<App />)
    expect(screen.queryByText(/daha fazla tasarruf/)).not.toBeInTheDocument()
    expect(screen.queryByText(/daha az tasarruf/)).not.toBeInTheDocument()
  })

  it('virgüllü tutarı doğru kaydeder: "10,5" → 10,5', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Aylık' }))
    await user.type(within(section('Gelir ekle')).getByPlaceholderText('0'), '10,5')
    await user.click(screen.getByRole('button', { name: 'Gelir ekle' }))
    expect(stored().entries.map((e: { amount: number }) => e.amount)).toEqual([10.5])
  })

  it('kredi kartı gider kategorisinde çift sayım uyarısı gösterir', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Aylık' }))
    await user.click(screen.getByRole('button', { name: 'Gider' }))
    await user.selectOptions(within(section('Gider ekle')).getByRole('combobox'), 'Kredi kartı')
    expect(screen.getByRole('note')).toHaveTextContent('ikisini birden girme')
  })

  it('net varlık borçları düşer ve yaklaşan ödemeyi gösterir', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Varlık' }))

    const assetForm = section('Varlık ekle')
    await user.type(within(assetForm).getByPlaceholderText('Örn. 3 çeyrek'), 'Maaş hesabı')
    await user.type(within(assetForm).getByPlaceholderText('0'), '50.000')
    await user.click(within(assetForm).getByRole('button', { name: 'Ekle' }))

    const debtForm = section('Borç ekle')
    await user.type(within(debtForm).getByPlaceholderText('Örn. Bonus kart'), 'Bonus kart')
    await user.type(within(debtForm).getByPlaceholderText('0'), '20.000')
    const due = debtForm.querySelector('input[type="date"]') as HTMLInputElement
    await user.type(due, '2099-01-15')
    await user.click(within(debtForm).getByRole('button', { name: 'Borç ekle' }))

    await user.click(screen.getByRole('button', { name: 'Özet' }))
    const hero = screen.getByText('Net varlık').closest('section') as HTMLElement
    expect(hero).toHaveTextContent(tl(30_000))
    expect(screen.getByText('Toplam borç').parentElement).toHaveTextContent(tl(20_000))
    expect(section('Yaklaşan ödemeler')).toHaveTextContent('Bonus kart')
  })
})

describe('fazla mesai', () => {
  it('çarpanı değiştirip mesai ekler; tutar gelire eklenmez, bekleyen alacak görünür', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Mesai' }))

    const settings = screen.getByRole('region', { name: 'Fazla mesai ayarları' })
    await user.type(within(settings).getByLabelText('Normal saat ücreti (TL)'), '200')
    const firstMultiplier = within(settings).getAllByLabelText('Çarpan (kat)')[0]
    await user.clear(firstMultiplier)
    await user.type(firstMultiplier, '1,75')
    await user.click(within(settings).getByRole('button', { name: 'Ayarları kaydet' }))
    expect(stored().overtimeSettings.rates[0].multiplier).toBe(1.75)

    await user.type(screen.getByLabelText('Saat'), '2,5')
    await user.click(screen.getByRole('button', { name: 'Mesai ekle' }))

    expect(stored().overtime).toEqual([
      expect.objectContaining({ hours: 2.5, multiplier: 1.75, hourlyRate: 200, paid: false }),
    ])
    expect(stored().entries).toEqual([])
    expect(screen.getAllByText(tl(875, true)).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: 'Ödendi' }))
    expect(stored().overtime[0].paid).toBe(true)
  })

  it('saat ücreti girilmeden mesai eklenmez', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Mesai' }))
    await user.type(screen.getByLabelText('Saat'), '2')
    await user.click(screen.getByRole('button', { name: 'Mesai ekle' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Önce ayarlardan saat ücretini gir.')
    expect(stored().overtime ?? []).toEqual([])
  })
})

describe('kart borcu akışı', () => {
  const addCard = async (user: ReturnType<typeof userEvent.setup>, amount: string) => {
    await user.click(screen.getByRole('button', { name: 'Varlık' }))
    const debtForm = section('Borç ekle')
    await user.type(within(debtForm).getByPlaceholderText('Örn. Bonus kart'), 'Bonus kart')
    await user.type(within(debtForm).getByPlaceholderText('0'), amount)
    await user.click(within(debtForm).getByRole('button', { name: 'Borç ekle' }))
  }

  it('kartla yapılan gider kart borcunu artırır, silinince geri alır', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addCard(user, '1.000')

    await user.click(screen.getByRole('button', { name: 'Aylık' }))
    await user.click(screen.getByRole('button', { name: 'Gider' }))
    const form = section('Gider ekle')
    await user.selectOptions(within(form).getByLabelText('Ödeme yöntemi'), 'Kart: Bonus kart')
    await user.type(within(form).getByPlaceholderText('0'), '250,50')
    await user.click(screen.getByRole('button', { name: 'Gider ekle' }))

    expect(stored().entries).toHaveLength(1)
    expect(stored().entries[0].kind).toBe('expense')
    expect(stored().debts[0].amount).toBe(1250.5)
    expect(section('Bu ay · Gider')).toHaveTextContent('kart: Bonus kart')

    vi.spyOn(window, 'confirm').mockReturnValue(true)
    await user.click(within(section('Bu ay · Gider')).getByRole('button', { name: 'Sil' }))
    expect(stored().debts[0].amount).toBe(1000)
  })

  it('borç ödemesi borcu düşer ve gider yazmaz', async () => {
    const user = userEvent.setup()
    render(<App />)
    await addCard(user, '1.000')

    const debts = section('Borçlarım')
    await user.click(within(debts).getByRole('button', { name: 'Ödeme yap' }))
    await user.type(within(debts).getByLabelText('Ödenen tutar (TL)'), '400')
    await user.click(within(debts).getByRole('button', { name: 'Borçtan düş' }))

    expect(stored().debts[0].amount).toBe(600)
    expect(stored().entries).toEqual([])
  })
})

describe('döviz alımı', () => {
  it('dolar alımı yatırım olarak kaydedilir ve varlıklara eklenir', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Aylık' }))
    await user.click(screen.getByRole('button', { name: 'Yatırım' }))
    const form = section('Yatırım ekle')
    await user.selectOptions(within(form).getByLabelText('Kategori'), 'Döviz')
    await user.selectOptions(within(form).getByLabelText('Para birimi'), 'Amerikan doları (USD)')
    await user.clear(within(form).getByLabelText('Miktar (USD)'))
    await user.type(within(form).getByLabelText('Miktar (USD)'), '100')
    await user.type(within(form).getByLabelText('Alış kuru (TL)'), '47,70')
    await user.click(screen.getByRole('button', { name: 'Yatırım ekle' }))

    const s = stored()
    expect(s.entries).toHaveLength(1)
    expect(s.entries[0]).toMatchObject({ kind: 'investment', category: 'Döviz', currency: 'usd', quantity: 100, unitPrice: 47.7, amount: 4770 })
    expect(s.assets).toEqual([expect.objectContaining({ type: 'usd', name: 'Dolar', amount: 100 })])
    expect(section('Bu ay · Yatırım')).toHaveTextContent('100 USD · kur 47,7 TL')
  })
})

describe('yedek hatırlatması', () => {
  it('veri varken hiç yedek yoksa hatırlatır, yedek alınınca kaldırır', async () => {
    const user = userEvent.setup()
    render(<App />)
    expect(screen.queryByText(/hiç yedek almadın/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Aylık' }))
    await user.type(within(section('Gelir ekle')).getByPlaceholderText('0'), '100')
    await user.click(screen.getByRole('button', { name: 'Gelir ekle' }))
    await user.click(screen.getByRole('button', { name: 'Özet' }))
    expect(screen.getByText(/hiç yedek almadın/)).toBeInTheDocument()

    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    await user.click(screen.getByRole('button', { name: 'Yedek al' }))
    expect(screen.queryByText(/hiç yedek almadın/)).not.toBeInTheDocument()
    expect(stored().lastBackupAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(screen.getByText(/Son yedek:/)).toBeInTheDocument()
  })
})

describe('ilk açılış rehberi', () => {
  it('boş uygulamada gösterilir, ilgili sekmeye götürür ve veri girilince kaybolur', async () => {
    const user = userEvent.setup()
    render(<App />)
    const guide = section('Başlarken')
    await user.click(within(guide).getByRole('button', { name: 'Kayıt ekle' }))
    expect(screen.getByRole('heading', { name: 'Aylık Finans' })).toBeInTheDocument()

    await user.type(within(section('Gelir ekle')).getByPlaceholderText('0'), '100')
    await user.click(screen.getByRole('button', { name: 'Gelir ekle' }))
    await user.click(screen.getByRole('button', { name: 'Özet' }))
    expect(screen.queryByRole('heading', { name: 'Başlarken' })).not.toBeInTheDocument()
  })
})

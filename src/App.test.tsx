import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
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

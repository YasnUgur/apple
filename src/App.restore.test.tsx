import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// iOS uygulamasını taklit eder: native platform ve Library klasöründe bir veri dosyası.
const files = vi.hoisted(() => new Map<string, string>())
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }))
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: {
    writeFile: vi.fn(async ({ path, data }: { path: string; data: string }) => {
      files.set(path, data)
      return { uri: path }
    }),
    readdir: vi.fn(async () => ({ files: [...files.keys()].map((name) => ({ name })) })),
    readFile: vi.fn(async ({ path }: { path: string }) => {
      if (!files.has(path)) throw new Error('File does not exist')
      return { data: files.get(path) }
    }),
  },
  Directory: { Library: 'LIBRARY' },
  Encoding: { UTF8: 'utf8' },
}))

import App from './App'

const KEY = 'apple-finans-v1'

describe('veri kaybına karşı native kopya', () => {
  beforeEach(() => {
    files.clear()
    localStorage.clear()
  })

  it('tarayıcı depolaması silinmişse veriyi uygulama dosyasından geri yükler', async () => {
    files.set('tudar-veri.json', JSON.stringify({ assets: [{ id: 'a', type: 'banka', name: 'Maaş hesabı', amount: 12345 }] }))
    render(<App />)
    await waitFor(() => expect(JSON.parse(localStorage.getItem(KEY) ?? '{}').assets?.[0]?.name).toBe('Maaş hesabı'))
    await userEvent.setup().click(screen.getByRole('button', { name: 'Varlık' }))
    expect(screen.getByText('Maaş hesabı')).toBeInTheDocument()
  })

  it('tarayıcıda veri varsa dosyadaki eski kopyayla ezmez ve dosyayı günceller', async () => {
    files.set('tudar-veri.json', JSON.stringify({ assets: [{ id: 'x', type: 'banka', name: 'Eski', amount: 1 }] }))
    localStorage.setItem(KEY, JSON.stringify({ assets: [{ id: 'y', type: 'banka', name: 'Güncel', amount: 2 }] }))
    render(<App />)
    await waitFor(() => expect(files.get('tudar-veri.json')).toContain('Güncel'), { timeout: 3000 })
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}').assets[0].name).toBe('Güncel')
  })
})

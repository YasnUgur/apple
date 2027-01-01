import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const unlock = vi.hoisted(() => vi.fn(async () => true))
vi.mock('./appLock', () => ({ unlock }))

import { LockGate } from './LockGate'

function setVisibility(state: 'hidden' | 'visible') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

describe('LockGate', () => {
  beforeEach(() => {
    unlock.mockReset()
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
  })

  it('kapalıyken içeriği doğrudan gösterir', () => {
    render(<LockGate enabled={false}><p>içerik</p></LockGate>)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(unlock).not.toHaveBeenCalled()
  })

  it('açılışta kilitlidir, doğrulama başarılı olunca açılır', async () => {
    unlock.mockResolvedValue(true)
    render(<LockGate enabled><p>içerik</p></LockGate>)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(unlock).toHaveBeenCalledTimes(1)
    expect(screen.getByText('içerik')).toBeInTheDocument()
  })

  it('başarısız doğrulamada kilitli kalır ve tekrar denenebilir', async () => {
    unlock.mockResolvedValueOnce(false).mockResolvedValueOnce(true)
    render(<LockGate enabled><p>içerik</p></LockGate>)
    expect(await screen.findByText('Doğrulama yapılamadı. Tekrar dene.')).toBeInTheDocument()
    await userEvent.setup().click(screen.getByRole('button', { name: 'Kilidi aç' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('arka plana geçince kilitlenir, geri gelince doğrulama ister', async () => {
    unlock.mockResolvedValue(true)
    render(<LockGate enabled><p>içerik</p></LockGate>)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    act(() => setVisibility('hidden'))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(unlock).toHaveBeenCalledTimes(1)

    act(() => setVisibility('visible'))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(unlock).toHaveBeenCalledTimes(2)
  })
})

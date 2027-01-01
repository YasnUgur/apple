import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const unlock = vi.hoisted(() => vi.fn(async () => true))
vi.mock('./appLock', () => ({
  unlock,
  lockStatus: async () => ({ available: true, biometry: 'faceId' }),
  biometryLabel: (b: string) => (b === 'faceId' ? 'Face ID' : 'Cihaz şifresi'),
}))

import App from './App'

const stored = () => JSON.parse(localStorage.getItem('apple-finans-v1') ?? '{}')

describe('Face ID ayarı', () => {
  beforeEach(() => unlock.mockReset())

  it('doğrulama başarısızsa kilit açılmaz; başarılıysa açılır ve kaydedilir', async () => {
    const user = userEvent.setup()
    render(<App />)
    const toggle = await screen.findByRole('button', { name: 'Face ID kilidini aç' })

    unlock.mockResolvedValueOnce(false)
    await user.click(toggle)
    expect(stored().appLock).toBe(false)

    unlock.mockResolvedValueOnce(true)
    await user.click(toggle)
    await waitFor(() => expect(stored().appLock).toBe(true))
    expect(screen.getByRole('button', { name: 'Face ID kilidini kapat' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Face ID kilidini kapat' }))
    expect(stored().appLock).toBe(false)
  })
})

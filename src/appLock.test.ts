import { beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ value: true }))
const plugin = vi.hoisted(() => ({
  status: vi.fn(async () => ({ available: true, biometry: 'faceId' as const })),
  authenticate: vi.fn(async () => ({ success: true })),
}))
vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => native.value },
  registerPlugin: () => plugin,
}))

import { biometryLabel, lockStatus, unlock } from './appLock'

describe('açılış kilidi köprüsü', () => {
  beforeEach(() => {
    native.value = true
    plugin.authenticate.mockClear()
  })

  it('uygulamada durumu ve doğrulama sonucunu native eklentiden alır', async () => {
    await expect(lockStatus()).resolves.toEqual({ available: true, biometry: 'faceId' })
    await expect(unlock('neden')).resolves.toBe(true)
    expect(plugin.authenticate).toHaveBeenCalledWith({ reason: 'neden' })
    plugin.authenticate.mockResolvedValueOnce({ success: false })
    await expect(unlock()).resolves.toBe(false)
  })

  it('eklenti hata verirse kilit kullanılamaz sayılır ve doğrulama başarısız olur', async () => {
    plugin.status.mockRejectedValueOnce(new Error('yok'))
    await expect(lockStatus()).resolves.toEqual({ available: false, biometry: 'none' })
    plugin.authenticate.mockRejectedValueOnce(new Error('yok'))
    await expect(unlock()).resolves.toBe(false)
  })

  it('web tarayıcısında kilit yoktur', async () => {
    native.value = false
    await expect(lockStatus()).resolves.toEqual({ available: false, biometry: 'none' })
    await expect(unlock()).resolves.toBe(true)
    expect(plugin.authenticate).not.toHaveBeenCalled()
  })

  it('biyometri türünü Türkçe adlandırır', () => {
    expect([biometryLabel('faceId'), biometryLabel('touchId'), biometryLabel('none')]).toEqual(['Face ID', 'Touch ID', 'Cihaz şifresi'])
  })
})

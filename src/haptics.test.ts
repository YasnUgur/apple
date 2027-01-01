import { beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ value: false }))
const impact = vi.hoisted(() => vi.fn(async () => {}))
const notification = vi.hoisted(() => vi.fn(async () => {}))

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.value } }))
vi.mock('@capacitor/haptics', () => ({
  Haptics: { impact, notification },
  ImpactStyle: { Light: 'LIGHT', Medium: 'MEDIUM' },
  NotificationType: { Success: 'SUCCESS' },
}))

import { haptic } from './haptics'

describe('haptic', () => {
  beforeEach(() => {
    impact.mockClear()
    notification.mockClear()
  })

  it('web tarayıcısında titreşim çağırmaz', async () => {
    native.value = false
    await haptic('medium')
    expect(impact).not.toHaveBeenCalled()
  })

  it('uygulamada türe göre titreşim verir', async () => {
    native.value = true
    await haptic()
    await haptic('medium')
    await haptic('success')
    expect(impact.mock.calls).toEqual([[{ style: 'LIGHT' }], [{ style: 'MEDIUM' }]])
    expect(notification).toHaveBeenCalledWith({ type: 'SUCCESS' })
  })

  it('eklenti hata verirse sessizce geçer', async () => {
    native.value = true
    impact.mockRejectedValueOnce(new Error('yok'))
    await expect(haptic()).resolves.toBeUndefined()
  })
})

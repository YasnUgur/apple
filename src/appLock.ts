import { Capacitor, registerPlugin } from '@capacitor/core'

/**
 * Açılış kilidi (Face ID / Touch ID, olmazsa cihaz şifresi). Native taraf:
 * ios/App/App/CapacitorView.swift içindeki AppLockPlugin. Web'de kilit yoktur.
 */
export type Biometry = 'faceId' | 'touchId' | 'none'
export type LockStatus = { available: boolean; biometry: Biometry }

type AppLockPlugin = {
  status(): Promise<LockStatus>
  authenticate(options: { reason?: string }): Promise<{ success: boolean; code?: number }>
}

let plugin: AppLockPlugin | null = null
function appLock(): AppLockPlugin {
  plugin ??= registerPlugin<AppLockPlugin>('AppLock')
  return plugin
}

const unavailable: LockStatus = { available: false, biometry: 'none' }

export async function lockStatus(): Promise<LockStatus> {
  if (!Capacitor.isNativePlatform()) return unavailable
  try {
    return await appLock().status()
  } catch {
    return unavailable
  }
}

/** Kimlik doğrulaması ister; başarılıysa true. Web'de kilit olmadığından hep true. */
export async function unlock(reason?: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true
  try {
    return (await appLock().authenticate({ reason })).success === true
  } catch {
    return false
  }
}

export function biometryLabel(b: Biometry): string {
  if (b === 'faceId') return 'Face ID'
  if (b === 'touchId') return 'Touch ID'
  return 'Cihaz şifresi'
}

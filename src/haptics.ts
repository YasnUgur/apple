import { Capacitor } from '@capacitor/core'

/**
 * Dokunsal geri bildirim (yalnızca iOS/Android uygulamasında). Web'de hiçbir şey yapmaz.
 * Hata olursa sessizce geçer: titreşim, kaydın kendisinden önemli değildir.
 */
export type HapticKind = 'light' | 'medium' | 'success'

export async function haptic(kind: HapticKind = 'light'): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  try {
    const { Haptics, ImpactStyle, NotificationType } = await import('@capacitor/haptics')
    if (kind === 'success') await Haptics.notification({ type: NotificationType.Success })
    else await Haptics.impact({ style: kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Light })
  } catch {
    // titreşim desteklenmiyor
  }
}

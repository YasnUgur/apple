import { Capacitor } from '@capacitor/core'

/**
 * iOS/Android uygulamasında yedek dosyasını cihazın paylaş menüsüyle verir
 * (Dosyalar'a Kaydet, AirDrop, mesaj…). WebView'da tarayıcı indirmesi çalışmadığı için gerekli.
 * Web'de false döner; çağıran taraf tarayıcı yöntemine geçer.
 */
export async function shareFileNative(name: string, text: string, title: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
    import('@capacitor/filesystem'),
    import('@capacitor/share'),
  ])
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: text,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  })
  await Share.share({ title, files: [uri] })
  return true
}

import { Capacitor } from '@capacitor/core'

/**
 * Verinin ikinci kopyası. iOS, yer daralınca WebView depolamasını (localStorage) silebilir;
 * uygulamada veri ayrıca uygulamanın kendi dosya alanına (Library) yazılır ve tarayıcı
 * depolaması boş açılırsa oradan geri yüklenir. Web'de tarayıcıdan kalıcı depolama istenir.
 * Dosya cihazdan çıkmaz; iCloud cihaz yedeğine dahildir.
 */
export const NATIVE_FILE = 'tudar-veri.json'
const DELAY_MS = 800

let pending: string | null = null
let timer: ReturnType<typeof setTimeout> | null = null

async function fs() {
  return import('@capacitor/filesystem')
}

/** Tarayıcının veriyi yer darlığında silmemesini ister (destekleyen tarayıcılarda). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

export async function writeNativeCopy(json: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false
  try {
    const { Filesystem, Directory, Encoding } = await fs()
    await Filesystem.writeFile({ path: NATIVE_FILE, data: json, directory: Directory.Library, encoding: Encoding.UTF8 })
    return true
  } catch {
    return false
  }
}

export async function readNativeCopy(): Promise<string | null> {
  if (!Capacitor.isNativePlatform()) return null
  try {
    const { Filesystem, Directory, Encoding } = await fs()
    // Önce var mı bak: olmayan dosyayı okumak Capacitor'ın loguna hata satırı düşürür.
    const { files } = await Filesystem.readdir({ path: '', directory: Directory.Library })
    if (!files.some((f) => f.name === NATIVE_FILE)) return null
    const { data } = await Filesystem.readFile({ path: NATIVE_FILE, directory: Directory.Library, encoding: Encoding.UTF8 })
    return typeof data === 'string' && data ? data : null
  } catch {
    return null
  }
}

/** Sık kayıtta dosyayı her tuşta yazmamak için kısa bir gecikmeyle yazar. */
export function mirrorToNative(json: string, delayMs = DELAY_MS): void {
  if (!Capacitor.isNativePlatform()) return
  pending = json
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void flushNativeCopy(), delayMs)
}

/** Bekleyen yazımı hemen yapar (uygulama arka plana geçerken). */
export async function flushNativeCopy(): Promise<boolean> {
  if (timer) clearTimeout(timer)
  timer = null
  const json = pending
  pending = null
  return json === null ? false : writeNativeCopy(json)
}

/**
 * Açılışta yedek dosyadan geri yükleme gerekir mi? Yalnızca tarayıcı depolaması boş açıldıysa
 * ve dosyada okunabilir bir kayıt varsa. Tarayıcıda veri varsa o esastır (dosya onun kopyası).
 */
export function pickRestore(localHadData: boolean, nativeRaw: string | null): unknown | null {
  if (localHadData || !nativeRaw) return null
  try {
    const parsed: unknown = JSON.parse(nativeRaw)
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

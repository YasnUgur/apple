import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ value: true }))
const files = vi.hoisted(() => new Map<string, string>())
const writeFile = vi.hoisted(() =>
  vi.fn(async ({ path, data }: { path: string; data: string }) => {
    files.set(path, data)
    return { uri: `file:///lib/${path}` }
  }),
)
const readFile = vi.hoisted(() =>
  vi.fn(async ({ path }: { path: string }) => {
    if (!files.has(path)) throw new Error('File does not exist')
    return { data: files.get(path) }
  }),
)

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.value } }))
const readdir = vi.hoisted(() => vi.fn(async () => ({ files: [...files.keys()].map((name) => ({ name })) })))

vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile, readFile, readdir },
  Directory: { Library: 'LIBRARY' },
  Encoding: { UTF8: 'utf8' },
}))

import {
  flushNativeCopy,
  mirrorToNative,
  NATIVE_FILE,
  pickRestore,
  readNativeCopy,
  requestPersistentStorage,
  writeNativeCopy,
} from './persistence'

describe('native veri kopyası', () => {
  beforeEach(() => {
    native.value = true
    files.clear()
    writeFile.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('uygulamada Library klasörüne yazar ve geri okur', async () => {
    await expect(writeNativeCopy('{"a":1}')).resolves.toBe(true)
    expect(writeFile).toHaveBeenCalledWith({ path: NATIVE_FILE, data: '{"a":1}', directory: 'LIBRARY', encoding: 'utf8' })
    await expect(readNativeCopy()).resolves.toBe('{"a":1}')
  })

  it('dosya yoksa okumaya çalışmadan null döner; web tarayıcısında hiçbir şey yapmaz', async () => {
    readFile.mockClear()
    await expect(readNativeCopy()).resolves.toBeNull()
    expect(readFile).not.toHaveBeenCalled()
    native.value = false
    await expect(writeNativeCopy('{}')).resolves.toBe(false)
    await expect(readNativeCopy()).resolves.toBeNull()
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('art arda kayıtlarda yalnızca son hâli bir kez yazar', async () => {
    vi.useFakeTimers()
    mirrorToNative('{"n":1}')
    mirrorToNative('{"n":2}')
    mirrorToNative('{"n":3}')
    expect(writeFile).not.toHaveBeenCalled()
    await vi.runAllTimersAsync()
    expect(writeFile).toHaveBeenCalledTimes(1)
    expect(files.get(NATIVE_FILE)).toBe('{"n":3}')
  })

  it('arka plana geçerken bekleyen yazımı hemen yapar', async () => {
    vi.useFakeTimers()
    mirrorToNative('{"n":9}')
    await expect(flushNativeCopy()).resolves.toBe(true)
    expect(files.get(NATIVE_FILE)).toBe('{"n":9}')
    await expect(flushNativeCopy()).resolves.toBe(false)
  })
})

describe('açılışta geri yükleme kararı', () => {
  it('tarayıcıda veri varsa dosyaya bakmaz', () => {
    expect(pickRestore(true, '{"entries":[]}')).toBeNull()
  })

  it('tarayıcı boşsa dosyadaki kaydı döner; bozuk ya da boş dosyayı yok sayar', () => {
    expect(pickRestore(false, '{"entries":[1]}')).toEqual({ entries: [1] })
    expect(pickRestore(false, null)).toBeNull()
    expect(pickRestore(false, '{bozuk')).toBeNull()
    expect(pickRestore(false, '42')).toBeNull()
  })
})

describe('kalıcı depolama izni', () => {
  it('destek yoksa ya da hata olursa false döner', async () => {
    const storage = Object.getOwnPropertyDescriptor(navigator, 'storage')
    Object.defineProperty(navigator, 'storage', { value: { persist: async () => true }, configurable: true })
    await expect(requestPersistentStorage()).resolves.toBe(true)
    Object.defineProperty(navigator, 'storage', { value: { persist: async () => { throw new Error('x') } }, configurable: true })
    await expect(requestPersistentStorage()).resolves.toBe(false)
    Object.defineProperty(navigator, 'storage', { value: undefined, configurable: true })
    await expect(requestPersistentStorage()).resolves.toBe(false)
    if (storage) Object.defineProperty(navigator, 'storage', storage)
  })
})

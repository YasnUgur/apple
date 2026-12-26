import { beforeEach, describe, expect, it, vi } from 'vitest'

const native = vi.hoisted(() => ({ value: false }))
const writeFile = vi.hoisted(() => vi.fn(async () => ({ uri: 'file:///cache/tudar-yedek.json' })))
const share = vi.hoisted(() => vi.fn(async () => ({})))

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => native.value } }))
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}))
vi.mock('@capacitor/share', () => ({ Share: { share } }))

import { shareFileNative } from './nativeShare'

describe('shareFileNative', () => {
  beforeEach(() => {
    writeFile.mockClear()
    share.mockClear()
  })

  it('web tarayıcısında false döner ve eklentileri çağırmaz', async () => {
    native.value = false
    await expect(shareFileNative('a.json', '{}', 'TUDAR yedek')).resolves.toBe(false)
    expect(writeFile).not.toHaveBeenCalled()
  })

  it('uygulamada dosyayı önbelleğe yazar ve paylaş menüsünü açar', async () => {
    native.value = true
    await expect(shareFileNative('tudar-yedek.json', '{"a":1}', 'TUDAR yedek')).resolves.toBe(true)
    expect(writeFile).toHaveBeenCalledWith({
      path: 'tudar-yedek.json',
      data: '{"a":1}',
      directory: 'CACHE',
      encoding: 'utf8',
    })
    expect(share).toHaveBeenCalledWith({ title: 'TUDAR yedek', files: ['file:///cache/tudar-yedek.json'] })
  })
})

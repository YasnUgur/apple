import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { unlock } from './appLock'

/**
 * Kilit açıkken içeriği örter (ekranlar kapanmaz, yarım kalan form kaybolmaz).
 * Uygulama arka plana geçince yeniden kilitlenir; uygulama değiştiricide içerik görünmez.
 */
export function LockGate({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [locked, setLockedState] = useState(enabled)
  const [failed, setFailed] = useState(false)
  const lockedRef = useRef(enabled)
  // Doğrulama sürerken (Face ID / şifre penceresi) gelen görünürlük olayları kilitlemez.
  const busy = useRef(false)

  const setLocked = useCallback((v: boolean) => {
    lockedRef.current = v
    setLockedState(v)
  }, [])

  const tryUnlock = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setFailed(false)
    const ok = await unlock()
    busy.current = false
    if (ok) setLocked(false)
    else setFailed(true)
  }, [setLocked])

  useEffect(() => {
    if (!enabled) {
      setLocked(false)
      return
    }
    const onVisibility = () => {
      if (busy.current) return
      if (document.visibilityState === 'hidden') setLocked(true)
      else if (lockedRef.current) void tryUnlock()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [enabled, setLocked, tryUnlock])

  // Kilitlenince doğrulamayı kendiliğinden başlat.
  useEffect(() => {
    if (enabled && locked && document.visibilityState !== 'hidden') void tryUnlock()
  }, [enabled, locked, tryUnlock])

  const showLock = enabled && locked
  return (
    <>
      <div aria-hidden={showLock || undefined} inert={showLock || undefined}>
        {children}
      </div>
      {showLock && (
        <div className="lock-screen" role="dialog" aria-modal="true" aria-labelledby="lock-title">
          <div className="lock-mark" aria-hidden="true">
            T
          </div>
          <h1 id="lock-title">TUDAR kilitli</h1>
          <p>{failed ? 'Doğrulama yapılamadı. Tekrar dene.' : 'Devam etmek için kimliğini doğrula.'}</p>
          <button className="btn" type="button" onClick={() => void tryUnlock()}>
            Kilidi aç
          </button>
        </div>
      )}
    </>
  )
}

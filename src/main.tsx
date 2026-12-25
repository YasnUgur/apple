import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './index.css'

// iOS/Android paketinde service worker kullanılmaz; uygulama dosyaları zaten cihazda.
if (import.meta.env.MODE !== 'native') registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// iOS paketinde açılış kontrolü: CI simülatörde bu satırı arar (Capacitor konsolu native çıktıya yazar).
if (import.meta.env.MODE === 'native') {
  window.setTimeout(() => {
    const tabs = document.querySelectorAll('nav button').length
    console.info(`TUDAR açıldı: ${tabs} sekme`)
  }, 1500)
}

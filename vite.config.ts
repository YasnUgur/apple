import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// `--mode native`: Capacitor paketi. Göreli yol, service worker yok (dosyalar uygulamanın içinde).
export default defineConfig(({ mode }) => ({
  base: mode === 'native' ? './' : '/apple/',
  plugins: [
    react(),
    VitePWA({
      disable: mode === 'native',
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'TUDAR',
        short_name: 'TUDAR',
        description: 'Own your financial world. Kişisel finans ve varlık takibi.',
        theme_color: '#000000',
        background_color: '#000000',
        display: 'standalone',
        orientation: 'portrait',
        lang: 'tr',
        start_url: '/apple/',
        scope: '/apple/',
        icons: [
          {
            src: 'pwa-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'pwa-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        navigateFallback: '/apple/index.html',
        // Ayrı statik sayfalar uygulama kabuğuna yönlendirilmez.
        navigateFallbackDenylist: [/\/gizlilik\.html$/],
      },
    }),
  ],
}))

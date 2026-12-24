import type { CapacitorConfig } from '@capacitor/cli'

/**
 * iOS (ve ileride Android) paketi. Web derlemesi GitHub Pages için `/apple/` altında
 * yayınlanır; native paket `npm run build:native` ile göreli yolla derlenir.
 */
const config: CapacitorConfig = {
  appId: 'com.yasnugur.tudar',
  appName: 'TUDAR',
  webDir: 'dist',
  ios: {
    // Web içeriği durum çubuğunun altına uzanır; boşlukları CSS'teki safe-area değişkenleri verir.
    contentInset: 'never',
    backgroundColor: '#000000',
  },
  plugins: {
    // fetch isteklerini native katmandan yapar: piyasa API'si için tarayıcı CORS kısıtı olmaz.
    CapacitorHttp: { enabled: true },
  },
}

export default config

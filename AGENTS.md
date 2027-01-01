# TUDAR — geliştirici ve ajan talimatları

Kişisel finans uygulaması (eski adı Defter). Slogan: "Own your financial world." React 19 + TypeScript + Vite PWA; ileride Capacitor ile iOS/Android.
Expo / React Native kullanılmıyor.

## Komutlar

- `npm run dev` — geliştirme sunucusu
- `npm run lint` — oxlint
- `npm run typecheck` — TypeScript denetimi
- `npm test` — Vitest birim ve bileşen testleri
- `npm run e2e` — Playwright uçtan uca testler (derleyip önizleme sunucusunda çalışır)
- `npm run build` — üretim derlemesi (GitHub Pages, `/apple/` yolu, service worker)
- `npm run build:native` — iOS paketi için derleme (`--mode native`: göreli yol, service worker yok) ve
  `cap sync ios`. Capacitor CLI Node 24 ister.

## iOS (Capacitor)

- Native proje `ios/` altında; Bundle ID `com.yasnugur.tudar`, yalnızca iPhone, dikey ekran.
- `.github/workflows/ios.yml`: PR'da derleyip imzalar (yükleme yok); `main`'e push ve elle
  çalıştırmada TestFlight'a yükler. İmzalama Xcode otomatik imzalaması + App Store Connect API
  anahtarıyla bulutta yapılır; repoda sertifika veya profil dosyası tutulmaz.
- Secret'lar: `APPLE_TEAM_ID`, `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8`, `IPHONE_UDID`. Değerleri loglara basılmaz.
- `.github/workflows/ios-adhoc.yml`: TestFlight'ı beklemeden test iPhone'una kurulum. `IPHONE_UDID`'deki cihazı
  kaydeder, Ad Hoc imzalar, `.ipa` ve manifesti `adhoc` Release'ine koyar (Safari'den itms-services ile kurulur).
  Elle çalıştırılır (workflow_dispatch).
- Uygulamanın kendi native eklentileri `ios/App/App/CapacitorView.swift` içindedir (`TudarBridgeViewController`
  kaydeder). Şu an: `AppLockPlugin` (Face ID / cihaz şifresi, LocalAuthentication). Yeni dosya eklemek
  `project.pbxproj` düzenlemesi ister; küçük eklentiler bu dosyaya yazılır. Topluluk eklentisi eklemeden önce
  `Package.swift`'in yerel `capacitor-ios` kopyasına bağlandığı kontrol edilir.
- `ios/App/App/public`, `capacitor.config.json` ve `CapApp-SPM/symlinks` derlemede üretilir, repoya girmez.

Bir değişikliği bitmiş saymadan önce lint, typecheck, test ve e2e geçmeli. CI aynı adımları çalıştırır;
`main`'e gelen her push yalnızca CI geçerse GitHub Pages'e yayınlanır.

## Kurallar

- Finansal hesaplamalar saf fonksiyonlar olarak yazılır ve test edilir; ekranlar hesap yapmaz.
  Yeni hesaplama çekirdeği `src/finance/` (para = kuruş cinsinden tam sayı, hesap + işlem modeli,
  FIFO portföy). Ekranlar M2/M3'te bu pakete taşınana kadar mevcut ekranlar `src/calc.ts` kullanır.
  `src/finance/` için kapsam eşiği %95'tir (`npm run coverage`, CI'da da çalışır).
- Para tutarlarında ondalıklı sayıyla toplama yapılmaz; `src/finance/money.ts` kullanılır.
- Kayıtların varlık ve borçlara etkisi (altın/döviz alımı, kartla harcama, borç ödemesi) `src/entryEffects.ts`
  içindeki saf fonksiyonlardadır; store yalnızca bunları çağırır.
- Veri iOS'ta ayrıca `Library/tudar-veri.json` dosyasına yazılır (`src/persistence.ts`); localStorage boş
  açılırsa oradan geri yüklenir. Olmayan dosyayı okumak simülatör kontrolünde hata sayılır; önce varlığına bakılır.
- Hesaplama kuralları: varlık alımı gider değildir; kartla harcama giderdir; kart borcu ödemesi
  ikinci kez gider oluşturmaz; net varlık = varlıklar − borçlar; aynı hareket iki kez sayılmaz.
- Kullanıcıdan gelen tutarlar `parseAmount` ile okunur (Türkçe "1.234,56" desteklenir);
  tutar alanları `type="number"` değil `inputMode="decimal"` metin alanıdır.
- Veri modeli değişirse `storage.ts` içindeki `normalizeData` eski veriyi ve yedekleri okumaya
  devam etmeli; bunun için test yazılır.
- Arayüz metinleri Türkçedir.
- API anahtarı, sertifika veya parola repoya ya da koda yazılmaz.
- Ürün planı ve modül sırası: "Defter — Proje analizi ve ürün geliştirme yol haritası" ve
  "TUDAR — Teknik değerlendirme raporu" dokümanları.
- Uyumluluk: depolama anahtarı `apple-finans-v1` ve yedek kimliği `apple-finans` eski verinin
  okunması için değiştirilmez; marka adı yalnızca görünen yerlerde kullanılır.

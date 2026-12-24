# TUDAR — geliştirici ve ajan talimatları

Kişisel finans uygulaması (eski adı Defter). Slogan: "Own your financial world." React 19 + TypeScript + Vite PWA; ileride Capacitor ile iOS/Android.
Expo / React Native kullanılmıyor.

## Komutlar

- `npm run dev` — geliştirme sunucusu
- `npm run lint` — oxlint
- `npm run typecheck` — TypeScript denetimi
- `npm test` — Vitest birim ve bileşen testleri
- `npm run e2e` — Playwright uçtan uca testler (derleyip önizleme sunucusunda çalışır)
- `npm run build` — üretim derlemesi

Bir değişikliği bitmiş saymadan önce lint, typecheck, test ve e2e geçmeli. CI aynı adımları çalıştırır;
`main`'e gelen her push yalnızca CI geçerse GitHub Pages'e yayınlanır.

## Kurallar

- Finansal hesaplamalar saf fonksiyonlar olarak yazılır ve test edilir; ekranlar hesap yapmaz.
  Yeni hesaplama çekirdeği `src/finance/` (para = kuruş cinsinden tam sayı, hesap + işlem modeli,
  FIFO portföy). Ekranlar M2/M3'te bu pakete taşınana kadar mevcut ekranlar `src/calc.ts` kullanır.
  `src/finance/` için kapsam eşiği %95'tir (`npm run coverage`, CI'da da çalışır).
- Para tutarlarında ondalıklı sayıyla toplama yapılmaz; `src/finance/money.ts` kullanılır.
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

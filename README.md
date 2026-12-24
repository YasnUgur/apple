# TUDAR

*Own your financial world.* Kişisel finans ve varlık takibi uygulaması (PWA, eski adı Defter). Hedef: App Store'da yayınlanan bir iOS uygulaması.

**Canlı prototip:** https://yasnugur.github.io/apple/

Veriler şimdilik yalnızca cihazda (`localStorage`) tutulur. Hesap / sunucu yok.

## iPhone'a uygulama gibi ekleme

1. Safari ile aç: https://yasnugur.github.io/apple/
2. **Paylaş** (kare + ok) → **Ana Ekrana Ekle**
3. Ana ekrandan tam ekran açılır; bir kez yüklendikten sonra çevrimdışı da çalışır.

## Özellikler

- Özet: net varlık (varlıklar − borçlar), toplam varlık ve borç, aylık gelir/gider/yatırım/tasarruf,
  yaklaşan ödemeler, JSON yedek al / geri yükle
- Aylık: tarihli gelir, gider ve yatırım kayıtları; altın alımında adet ve birim fiyat
- Varlık: banka, nakit, altın türleri, döviz, hisse, fon; kredi kartı / kredi / taksit borçları
- Piyasa: altın ve döviz fiyatlarını çekme (eksik fiyatlar öncekini korur), elle düzeltme
- Analiz: son aylar, ay detayı, varlık dağılımı

## Geliştirme

```bash
npm install
npm run dev
```

Kontroller:

```bash
npm run lint && npm run typecheck && npm test && npm run e2e
```

Ayrıntılı kurallar için `AGENTS.md` dosyasına bakın.

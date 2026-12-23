# 3D Oyunlar: Kalite İncelemesi ve Kabul Ölçütleri

İncelenen oyunlar: Parkur, Mini Golf, Denge Topu, Blok Kırıcı ve Uzay Avcısı.

## Ortak bulgu ve düzeltme

- **P1 — Başlangıç, mola ve sonuç katmanları açılmıyordu.** Oyunlar `showStart`, `showPause` ve `showGameOver` yöntemlerini çağırıyordu; ortak `createStage` API'si bu yöntemleri sunmadığı için isteğe bağlı çağrılar sessizce etkisiz kalıyordu. Ortak API artık başlangıç kurallarını, devam/yeniden başlatma seçeneklerini ve oyun sonu sonuç kartını gösteriyor. `root` seçeneği de oyunların verdiği çerçeveyle eşlendi.
- **P2 — Sekmeden ayrılma girdiyi ve tur durumunu belirsiz bırakabiliyordu.** Aktif oyunlar gizli sekmede otomatik duraklatılıyor; Denge Topu ve Uzay Avcısı tutulan tuş/ateş girdilerini temizliyor.

## Oyun başına bulgular

| Oyun | Bulgu | Düzeltme / kabul ölçütü |
| --- | --- | --- |
| Parkur | Hazır ve duraklatılmış durumda pist zemini kayıyor; koşucu bacak animasyonu da ilerliyordu. | Pist ve koşu animasyonu yalnızca tur çalışırken ilerler. Başlangıç kartı, mola kartı, devam ve yeniden başlatma çalışır. |
| Mini Golf | Top yuvarlanırken Mola etkisizdi; P kısayolu yardımda yazmasına rağmen bağlı değildi. Delik tamamlandıktan sonraki kısa geçiş de duraklatılamıyordu. | Aiming/rolling/holed durumlarında mola topu veya delik geçişini dondurur; devam aynı durumdan sürdürür. P ve düğme aynı geçişi kullanır. |
| Denge Topu | Duraklatma sırasında elmasların dönüşü sürüyordu; arka plandaki sekmeden dönünce tur devam edebiliyordu. | Elmas dönüşü yalnızca oyun çalışırken ilerler; gizlenen sekme turu duraklatır ve yön tuşlarını temizler. |
| Blok Kırıcı | Hazır durumdayken Boşluk doğrudan topu fırlatıp başlangıç ekranının arkasında oyun başlatabiliyordu. | Boşluk, görünür başlangıç kartının Başla eylemini çağırır; kart kapanır ve oyun bir kez başlar. Mola sırasında güçlendirme dönüşleri donar. |
| Uzay Avcısı | Mola sırasında yıldız alanı ve motor alevi animasyonları sürüyordu; tutulan ateş/yön girdileri sekme odağı kaybında kalabiliyordu. | Arka plan animasyonları yalnızca tur çalışırken ilerler; sekme gizlenince tur duraklar ve klavye/fare ateşi bırakılır. |

## Doğrulama ve kalan kapsam

- Tüm beş sayfada ortak başlangıç kartı tarayıcıda görüldü. Parkur'da Başla, P ile mola ve Devam et; Blok Kırıcı'da Boşluk ile başlangıç akışı elle doğrulandı.
- Mini Golf mantık testinde yuvarlanan topun mola sırasında değişmediği ve devamdan sonra hareket ettiği doğrulandı.
- Yayın önbelleği için `npm run bump -- kalite20260929` çalıştırıldı; tüm yerel varlık referansları ortak sürüme alındı. Sayfa yeni sürümle yeniden yüklendi ve konsolda hata/uyarı görülmedi.
- `npm run test:static`: 336 test geçti, hata yok. Bu inceleme masaüstü tarayıcıda yapıldı; gerçek dokunmatik cihaz, mobil yön değişimi ve tam ekran davranışı fiziksel cihazda ayrıca kabul testine alınmalıdır.

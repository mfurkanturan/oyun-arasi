# Oyun Arası: proje kuralları

Statik, derleme adımı olmayan oyun kataloğu (GitHub Pages). Tanıtım: `README.md`. Yapı ve dosyalar: `docs/GELISTIRICI-REHBERI.md`.

**Her değişiklikten sonra:** `npm run bump` (JS/CSS değiştiyse), sonra `npm run check`. `firestore.rules` değiştiyse ayrıca `npm test`.
`check` başarısızsa iş bitmiş sayılmaz; `main`'e giden sürüm de yayımlanmaz.

Etiketler: **[test]** otomatik denetlenir · **[kısmen]** bir bölümü denetlenir · **[inceleme]** elle bakılır.
Numaralar `tests/project-rules.test.mjs` içindeki test adlarıyla aynıdır; bir kuralı değiştirirsen testini de değiştir.

## Mimari
1. **[test]** Her oyunda `index.html`, `script.js`, `styles.css`, `logic.js`, `logic.test.mjs` bulunur.
2. **[test]** `logic.js` saftır: DOM, `localStorage`, zamanlayıcı kullanmaz. `step()` verilen durumu değiştirmez, yenisini döndürür.
3. **[test]** Oyunlar birbirinin dosyasını içe aktarmaz; ortak kod kökte ya da `games/cards.js`'te durur. İstisna: Kelime Merdiveni'nin üretici ve test dosyaları Harfle'nin engelli kelime listesini okur.
4. **[inceleme]** Yayımlanan klasör adı ve kayıt kimliği değişmez; görünen ad değişebilir.
5. **[test]** Mantıkta rastgelelik parametreyle (`random = Math.random`) ya da tohumla gelir. Günlük ve çevrimiçi oyunlar `rng.js` kullanır.
6. **[test]** Hazır kütüphanenin tek kopyası `assets/vendor/` içindedir.
7. **[kısmen]** Çatı ve derleme adımı eklenmez. Dış betik yalnızca testteki izinli adreslerden yüklenir.

## Arayüz
8. **[test]** Site başlığı her sayfada aynıdır.
9. **[test]** Tam ekran, başlangıç, mola ve sonuç kartları ortak modüllerden gelir (`game-fullscreen.js`, `game-fit.js`, `game-stage.js`).
10. **[test]** `alert`, `confirm`, `prompt` yerine `game-dialog.js`.
11. **[kısmen]** Az hareket tercihi desteklenir. CSS ortak kuralla çözülür; canvas/3B sarsıntı, yanıp sönme ve kamera efektini oyun kendisi kapatır (`prefersReducedMotion`).
12. **[kısmen]** Oyun klavye, fare ve dokunmatikle oynanır, 360 pikselde taşmaz. Kısayollar yazı alanlarında çalışmaz (`isTyping`). 3B sahnede sağ/sol girdisi `SCREEN_RIGHT` ile çevrilir.
13. **[kısmen]** Arayüz Türkçedir; Türkçe metinde `toLocaleUpperCase('tr-TR')`.

## Oyun kalitesi
14. **[kısmen]** Üretilen her bulmaca ve bölüm çözülebilirdir; bunu oyunun mantık testi kanıtlar.
15. **[kısmen]** Sekme gizlenince süre ve oyun durur, basılı tuşlar bırakılır.
16. **[kısmen]** Hareket kare hızına bağlı olmaz: fizik `createFixedStep`, yumuşatma `smoothing` ile. Karede sabit miktar artırıp azaltma.
17. **[inceleme]** Bot, oyuncuyla aynı kural işlevlerini kullanır.
18. **[kısmen]** Başka oyunların adı, karakteri, görseli, müziği ya da bölümü kullanılmaz; arama etiketleri de dahil.

## Veri ve güvenlik
19. **[test]** Firebase kitaplığına yalnızca `firebase-client.js`, `games/harfane/firebase.js` ve `games/dort-tas/rooms.js` erişir. Yalnızca rekor saklayan oyunlar `createRecords`, diğerleri `syncGameOnAccountChange` (`read`, `write`, `isValid`) kullanır ve değişiklikte `save` çağırır.
20. **[kısmen]** Oyun girişsiz de çalışır. Kayıt anahtarı `oyunarasi-<kimlik>` ile başlar; bozuk kayıt oyunu çökertmez.
21. **[test]** `firestore.rules`, emülatör testleri geçmeden yayımlanmaz. Yeni alan yeni test ister.
22. **[kısmen]** Kullanıcıdan gelen metin `textContent` ile ya da `escapeHtml` üzerinden basılır.
23. **[test]** Gizli anahtar depoya girmez; Firebase anahtarı yayında eklenir.

## Reklam ve gizlilik
24. **[test]** Onay yoksa ya da bilinmiyorsa reklam yüklenmez.
25. **[test]** Reklam oyun alanından en az 150 piksel uzak durur.
26. **[kısmen]** Yeni veri toplama ya da dış betik eklenirse `gizlilik/` ve `cerezler/` aynı değişiklikte güncellenir.

## Test ve yayın
27. **[test]** Yerel JS/CSS bağlantıları aynı `?v=` sürümünü taşır.
28. **[test]** `npm run check` geçmeden site yayımlanmaz (`deploy-pages.yml`).
29. **[kısmen]** Denetim betiği hata bulunca başarısız koduyla çıkar.
30. **[test]** Denetimler bütün sayfaları, `test:static` bütün test dosyalarını kapsar.
31. **[inceleme]** Düzeltilen her hata için o hatayı yakalayan test eklenir.

## Depo düzeni
32. **[test]** Yeni oyun aynı değişiklikte `catalog.js`, kapak, `rekorlarim/records.js`, `firebase-client.js`, `firestore.rules`, README ve geliştirici rehberine eklenir.
33. **[inceleme]** Her commit tek konudur (`Oyun adı: ne değişti`); değişiklik biriktirilmez.
34. **[test]** Araç çıktıları ve kişisel ayarlar `.gitignore`'dadır.

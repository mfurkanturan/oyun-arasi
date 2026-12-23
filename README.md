<div align="center">

# 🎮 Oyun Arası

### Kısa molalar için mini oyunlar — tarayıcıda, kurulum ve reklam olmadan.

[![Oyna](https://img.shields.io/badge/Oyna-krayirhan.github.io%2Foyun--arasi-2C6326?style=for-the-badge)](https://krayirhan.github.io/oyun-arasi/)

![Vanilla JS](https://img.shields.io/badge/Vanilla%20JS-ES%20Modules-F7DF1E?logo=javascript&logoColor=black)
![Firebase](https://img.shields.io/badge/Firebase-Auth%20%2B%20Firestore-FFCA28?logo=firebase&logoColor=black)
![GitHub Pages](https://img.shields.io/badge/Hosting-GitHub%20Pages-222?logo=github)

<img src="assets/landing/hero-v2.webp" alt="Oyun Arası ana sayfa" width="720" />

</div>

---

**Oyun Arası**, 24 mini oyunu tek bir yerde toplayan statik bir oyun platformudur. Framework ve derleme adımı yoktur; saf HTML/CSS/JavaScript ile yazılmıştır ve GitHub Pages üzerinden yayımlanır. Oyunlar cihazda kaydolur; isteğe bağlı hesapla giriş yapınca ilerleme ve rekorlar Firebase ile cihazlar arasında eşitlenir.

👉 **[krayirhan.github.io/oyun-arasi](https://krayirhan.github.io/oyun-arasi/)**

## 🕹️ Oyunlar

| Kategori | Oyunlar |
|---|---|
| **Kelime** | Harfle (günlük) · Kelime Merdiveni (günlük) · Kelime Avı |
| **Bulmaca** | 2048 · Sudoku (3 seviye, tek çözümlü) · Blok Düşür · Mahjong · Şekil Birleştir · Hafıza Kartları · Mayın Tarlası · Balon Patlat |
| **Masa ve kart** | Okey (botlara karşı) · Pişti · Tavla · Solitaire (Klondike) · Dört Taş · XOX |
| **Aksiyon** | Zıpkın: Volkana Yolculuk (24 bölümlük platform oyunu) · Araba Yarışı · 3D Parkur · 3D Uzay Avcısı · 3D Denge Topu · 3D Mini Golf · 3D Blok Kırıcı |

## ✨ Öne çıkanlar

- **Kurulumsuz:** Tarayıcıda açılır, masaüstü ve telefonda çalışır; tam ekran desteği tüm oyunlarda ortaktır.
- **Kayıtlar korunur:** Skorlar ve oyun durumu cihazda tutulur; giriş yapılırsa `users/{uid}/games/{gameId}` altında eşitlenir. Firebase yüklenemese bile oyun açılır.
- **Ana sayfa:** Günün bulmacaları, kaldığın oyun ve arkadaşla oynananlar üstte; bütün oyunlar hemen altında, kategorileriyle.
- **Ekrana sığan oyunlar:** Oyun alanı masaüstünde sayfaya, tam ekranda ekrana kendiliğinden sığar.
- **Profilim sayfası:** Günlük seriler, favoriler, son oynananlar ve rekorlar tek yerde.
- **Ortak oyun kabuğu:** Başlık, panel, tam ekran, onay kartları ve öneriler her oyunda aynıdır.
- **Test edilmiş mantık:** Oyun kuralları `logic.js` dosyalarında ayrıdır ve Node test koşucusuyla doğrulanır; Firestore güvenlik kuralları emülatörde test edilir.

## 🚀 Yerelde çalıştırma

Modül importları kullanıldığı için dosyayı doğrudan açmak yerine basit bir statik sunucu kullan:

```bash
git clone https://github.com/Krayirhan/oyun-arasi.git
cd oyun-arasi
npx serve .
```

### Testler

Node 22+ gerekir; Firestore kural testleri için ayrıca Java 21+ gerekir.

```bash
npm install
npm run check        # proje kuralları, statik testler ve HTML/CSS/erişilebilirlik denetimi
npm run test:logic   # yalnızca oyun mantığı testleri (emülatörsüz)
npm test             # Firestore kural testleri + tüm oyun testleri
```

## 📁 Yapı

```
tokens.css                        Tasarım seti: renk, yazı ve ölçüler
index.html, home.js, catalog.js   Ana sayfa ve oyun kataloğu
games/<oyun>/                     Her oyunun kendi klasörü (arayüz, logic.js, testler)
game-*.js / play-page.css         Oyun sayfalarının ortak kabuğu, sığdırma ve tam ekran
firebase-client.js, account.js    Hesap ve bulut eşitleme
firestore.rules                   Erişim kuralları (main'e gelince Actions ile yayımlanır)
rekorlarim/                       Profilim sayfası (rekorlar, favoriler, seriler)
CLAUDE.md                         Proje kuralları (npm run check denetler)
```

Yeni oyun ekleme, ortak sayfa parçaları (`npm run pages`), önbellek sürümü (`npm run bump`), tam ekran ve dağıtım ayrıntıları için: **[Geliştirici Rehberi](docs/GELISTIRICI-REHBERI.md)** · Firebase kurulumu için: [FIREBASE_SETUP.md](FIREBASE_SETUP.md).

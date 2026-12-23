# Oyun Arası — Geliştirici Rehberi

Mini oyunları tek bir yerde toplayan, statik olarak GitHub Pages'te yayımlanan oyun kataloğu.

## Klasör yapısı

- `tokens.css`: tasarım seti; renk, yazı, köşe ve ölçülerin tek kaynağı, ortak sayfa başlangıcı ve oyun kartı. Her sayfada ilk yüklenen stildir. Yeni renk gerekince önce buraya bakılır.
- `index.html`, `styles.css`, `home.js`: ana sayfa; "Bugün", "Devam et" ve "Arkadaşınla oyna" kartları, kategori şeridi ve kapak ızgarası. Süzgeç `?kategori=` ile (`word`, `puzzle`, `table`, `action`, `friends`, `fav`), arama `?q=` ile açılır; eski `logic`, `number` ve `classic` bağlantıları yeni kategorilere gider.
- `home-search.js`: ana sayfadaki canlı arama kutusu.
- `daily.js`: günlük bulmacaların bugünkü durumu ve serileri. Seri kuralını oyunun kendi `logic.js` dosyasından alır.
- `catalog.js`: kategoriler ve oyun listesi; ana sayfa, öneriler, Profilim ve konum çubukları buradan çizilir.
- `scripts/page-parts.mjs`: başlık, konum çubuğu ve alt bilginin tek kaynağı. Değiştirince `npm run pages` bütün sayfalara yazar; sayfalar düz HTML kalır, site derleme istemez. Elle yapılan farkı `tests/site-header.test.mjs` yakalar.
- `site-header.css`: başlık, arama önerileri ve alt bilgi stilleri.
- `game-dialog.js`: oyun içi onay kartı (`confirmDialog`). Oyunlar tarayıcının `confirm()` penceresi yerine bunu kullanır; kart oyun panelinin içinde, oyunun renkleriyle açılır ve tam ekranda da görünür.
- `game-shell.js`: oyun panelinin skor çubuğu ile araç çubuğunu (ad, düğmeler, favori, tam ekran) kurar, önerileri ve "Nasıl oynanır?" kartını yönetir.
- `game-fit.js`: tahtayı masaüstünde sayfaya, tam ekranda ekrana sığdırır. `game-fullscreen.js`: tam ekran düğmesi, tuşları, geri tuşu ve ekranın açık kalması. `game-related.js`: oyun kartı ve öneriler.
- `game-shell.css`: oyunların vurgu renkleri ve içlerinde kullandıkları küçük parçalar.
- `assets/landing/`: ana sayfadaki hero, kart ve oyun kapağı görselleri.
- `assets/covers/`: oyun kapakları. Kare, köşelere kadar dolu ve oyunun adı üstünde yazılıdır. `node scripts/build-covers.mjs <görsel> <ad>` ile eklenir; değişen kapak yeni adla (`-v2`) girer.
- `play-page.css`: oyun sayfası düzeni. Masaüstünde üstte oyun ve yanında öneriler, altta nasıl oynanır, kontroller ve hedef; telefonda aynı sırayla tek sütun. Panel zemini oyunun `--frame` rengidir; üstündeki beyaz ve sarı yazı okunacak kadar koyu olmalıdır (`tests/page-layout.test.mjs`).
- `games/2048/`: 2048 oyununun arayüzü, kuralları ve cihaz/bulut kayıtları.
- `games/sudoku/`: Kolay, Orta ve Zor seviyeli, her seferinde tek çözümlü yeni bulmaca üreten Sudoku; not modu, geri alma, ipucu ve seviye rekorları.
- `games/sekil/`: Şekil Birleştir; 8×8 tahtaya üçer parça yerleştirilir, dolan satır ve sütunlar temizlenir.
- `games/kelime-avi/`: Kelime Avı; 12 temadan kelimeler 8×8, 10×10 ya da 12×12 harf tablosuna gizlenir, oyuncu çizerek bulur.
- `games/kelime-merdiveni/`: Kelime Merdiveni; Harfle'nin Türkçe sözlüğünden 120 BFS ile doğrulanmış günlük/sefer bulmacası, arşiv, harf ipucu ve üç yıldızlı en kısa yol puanı.
- `games/balon-patlat/`: Balon Patlat; kesintisiz yükselen dört işlem balonları arasından hedef sayıyı veren balonu elden fırlatılan dartla vurma oyunu (vurunca hedef hemen değişir); 60 saniye (doğru +1 sn, yanlış −2 sn) ve 3 can.
- `games/tetris/`: Blok Düşür (düşen blok oyunu; klasör ve kayıt kimliği `tetris` olarak kaldı); 7'li torba, döndürme ve duvar tekmeleri, gölge parça, tutma, sıradaki 3 parça ve her 10 satırda hızlanma.
- `games/soliter/`: Solitaire (Klondike; klasör ve kayıt kimliği `soliter`); 1 ya da 3 kart çekiş, sürükle-bırak ve dokununca otomatik taşıma, geri alma ve otomatik bitirme.
- `games/mahjong/`: Mahjong (eşleştirmeli solitaire); 46, 102 ve 144 taşlık üç dizilim, her zaman çözülebilir dağıtım, ipucu, karıştırma ve geri alma.
- `games/okey/`: Klasik Okey; üç bota karşı, jokerli taş düzenleri, yedi çift ve beş el galibiyetli maç.
- `games/pisti/`: Pişti; resimli vektör kart destesi, canlı keçe/ahşap masa, pişti animasyonu ve 101 puanlık botlu maç.
- `games/dort-tas/`: Dört Taş; 7×6 tahta, üç bot seviyesi, aynı cihaz ve sürüm kontrollü Firebase oda modu.
- `games/araba/`: Araba Yarışı; 4 şeritli sonsuz yol, hızlanan trafik (her dalgada geçilebilir bir şerit açık kalır), jetonlar ve skor rekoru.
- `games/platform-macera/`: Zıpkın: Volkana Yolculuk; orman, saat kulesi ve volkan dünyalarında 24 el yapımı bölümlük hızlı platform oyunu. Değişken zıplama, duvardan sekme, 8 yönlü dash, anında yeniden doğma, sabit adımlı fizik (`logic.js`), canvas çizimi (`render.js`) ve WebAudio sesleri (`audio.js`); bölümler `levels.js` içindeki kurucuyla tile koordinatlarında tanımlanır.
- `games/harfane/`: Harfle oyununun arayüzü, oyun mantığı ve kelime listeleri.
- `games/xox/`: Aynı cihazda iki kişilik XOX ve skor kaydı.
- `games/hafiza/`: 4×4 ve 6×6 Hafıza Kartları, rekorlar ve oturum kaydı.
- `games/mayin-tarlasi/`: Üç zorluk seviyeli Mayın Tarlası ve oyun/rekor kaydı.
- `games/tavla/`: Tavla; bota karşı ya da aynı cihazda, üç bot seviyesi.
- `games/parkur/`: Çatı Hattı; üç şeritli, 720 metrelik 3B zamana karşı parkur (atla, kay, şerit değiştir).
- `games/uzay/`: 3D Uzay Avcısı; dalga dalga gelen asteroit ve dronlara karşı uzay savaşı.
- `games/denge-topu/`: 3D Denge Topu; hızlanan topu platformda tutma ve engelden kaçma.
- `games/mini-golf/`: 3D Mini Golf; beş delik, sapan ya da klavyeyle vuruş, en az vuruş rekoru.
- `games/blok-kirici/`: 3D Blok Kırıcı; tünelde raketle top sektirme, çoklu top ve geniş raket güçlendirmeleri.
- `game-runtime.js`: oyunların ortak çalışma yardımcıları (sabit adımlı döngü, ekran yönü, klavye koruması, az hareket tercihi, rekor kaydı).
- `game-stage.js`: başlangıç, mola ve sonuç kartlarının ortak sahnesi.
- `game-search.js`: ana sayfadaki canlı aramanın eşleştirme kuralı.
- `assets/vendor/`: hazır kütüphanelerin tek kopyası (Three.js).
- `ads.js`, `ads-policy.js`, `ads-config.js`, `ads.css`: reklam katmanı ve onay kuralları. Kurulum: `ADS_SETUP.md`.
- `firebase-client.js`, `account.js`, `account.css`: ortak hesap, Firebase bağlantısı ve oyun ilerlemesi eşitlemesi.
- `library.js`: favoriler ve son oynanan oyunlar (cihazda; girişliyse profildeki `library` alanıyla eşitlenir). Oyun sayfasındaki ♥ düğmesi ve son oynanan kaydı `game-shell.js`'te, ana sayfadaki kart ve süzgeç `home.js`'te, listeler `rekorlarim/`'dadır.
- `rekorlarim/`: Profilim sayfası (klasör adı değişmez). `records.js` cihazdaki ve hesaptaki en iyi sonuçları birleştirir, `profile.js` sayfayı çizer: günlük seriler, favoriler, son oynananlar, rekorlar.
- `firestore-codec.js`: Firestore'un saklayamadığı iç içe dizileri (ör. 2048 tahtası) kayıt sırasında metne çevirir.
- `cloud-sync.js`: oyunların Firebase'i sonradan yüklediği ara katman. Oyunlar `firebase-client.js` yerine bunu içe aktarır; Firebase yüklenemezse oyun yine açılır ve cihazda kaydolur.
- `firebase-config.js`, `firestore.rules`, `firebase.json`: Oyun Arası Firebase yapılandırması ve erişim kuralları. `firestore.rules` `main` dalına gelince `.github/workflows/deploy-firestore-rules.yml` ile otomatik yayımlanır (kurulum: `FIREBASE_SETUP.md`).

Yeni bir oyun, kendine ait `games/<oyun-adi>/` klasöründe tutulur. Sayfası için mevcut bir oyun sayfası (örneğin `games/sudoku/index.html`) kopyalanır ve `npm run pages` çalıştırılır; başlık ve konum çubuğu katalogdan yazılır. Sayfa sırası sabittir: `.play-panel` (`.play-bar`, `.play-options`, `.board-frame`, `.status`), `.game-details` (`.play-intro`, `.how-card` içinde `.shortcuts`, `.goal-card`), `.more-card`. Oyuna özgü tahta stilleri kendi `styles.css` dosyasında kalır. Oyun ve `catalog.js` listesine bir satır olarak eklenir. Oyun sayfası ortak `game-shell.css` ve `play-page.css` stillerini, `<body class="game-page" data-game="<oyun-adi>">` kimliğini ve `game-shell.js` davranışlarını kullanır; vurgu rengi `game-shell.css` içinde tanımlanır. Ana sayfadaki ızgara, arama ve kategori filtreleri katalogdan otomatik çalışır. Oyunlar cihazda kaydolur; giriş yapıldığında desteklenen oyun ilerlemesi `users/{uid}/games/{gameId}` altında eşitlenir. Yeni hesap profili bütün oyunlar için sıfır başlangıç istatistikleriyle açılır. Harfle Antrenman torbası cihazda kalır; Harfle’nin mod seçimi ve özel oyun ekranı da aynı ortak üst alanı, yönerge ve öneri kartlarını kullanır.

### Tam ekran

Tam ekran bütün oyunlarda `game-fullscreen.js` tarafından yönetilir; oyunlar tam ekranı kendileri istemez. Panel `.play-panel.is-fullscreen` sınıfıyla ekranı kaplayan sabit bir sütuna dönüşür (başlık, tahta, alt çubuk). Tarayıcı tam ekranı destekleniyorsa ayrıca `<html>` üzerinde istenir ve adres çubuğu gizlenir; desteklenmiyorsa (iPhone) aynı yerleşim yedek mod olarak açılır. Çıkış: buton, Esc, mobilde geri tuşu; F kısayolu açıp kapatır. Tam ekrandayken ekran kararmaz, telefonda oyunun tercih ettiği yöne kilitlenmeye çalışılır, kilit yoksa kısa bir "telefonu çevir" ipucu çıkar.

Tahta sığdırma: `game-fit.js`, masaüstünde sayfa içinde ve her cihazda tam ekranda sığdırılacak öğenin (varsayılan `.board-frame`) genişliğini `--fs-fit-w` değişkeniyle ayarlar ve her şey ekrana sığana kadar sekant yöntemiyle yaklaşır. Bu yüzden her oyunun `styles.css` dosyasında, yalnızca `.play-panel.is-fitted` altında (iki durumda da bu sınıf vardır), tahtanın ekran yüksekliğinden değil çerçeve genişliğinden boyutlanmasını sağlayan birkaç kural bulunur (örneğin `.play-panel.is-fullscreen .board { width: 100%; }`). Yatay ekranda yan yana düzenler (Sudoku tuş takımı, Şekil tepsisi, Kelime Avı listesi, Tetris ve Araba dokunmatik tuşları, Harfle klavyesi) de bu kurallardadır. Tahtasını JS ile ölçen oyunlar `game:fullscreenfit` olayını dinleyip hemen yeniden ölçer; giriş/çıkışta `game:fullscreenchange` yayınlanır. Oyun başına ayarlar (`fit` seçicisi, `key: false` ile F kısayolunu kapatma, `orientation`) `game-shell.js` içindeki `FULLSCREEN_OPTIONS` nesnesindedir. Yeni bir oyun eklerken tahtanın tam ekranda genişlikten boyutlandığını `tests/fullscreen.test.mjs` denetler.

Yeni tahtalar kapsayıcılarının kullanılabilir genişlik ve yüksekliğine göre ölçeklenir; kare tahtalar kare oranını korur. Kısa ekranlarda oyun alanı önceliklidir, yan ve alt bilgiler sayfa kaydırmasıyla erişilebilir kalır. Yeni oyunlar 320×640, 390×844, 768×1024, 1024×768, 1366×768 ve 1920×1080 görünümlerinde yatay taşma ve erişilemeyen kontrol açısından doğrulanır.

Yeni oyunların bağımsız kuralları `logic.js` dosyalarında tutulur. Oyun klasörlerindeki küçük modül tanımları tarayıcı importlarını ve Node.js testlerini aynı biçimde çalıştırır.

Testler kökteki geliştirme bağımlılıklarıyla çalışır (Node 22+ ve Firestore emülatörü için Java 21+ gerekir):

```sh
npm install
npm test          # Firestore kural testleri (emülatörde) + tüm oyun mantığı testleri
npm run test:logic  # yalnızca oyun mantığı testleri, emülatörsüz
npm run check       # proje kuralları, statik testler ve HTML/CSS/erişilebilirlik denetimi
```

**Önbellek sürümü:** Cloudflare JS/CSS dosyalarını saatlerce önbellekte tutar. Bir JS ya da CSS dosyası değiştiğinde `npm run bump` çalıştırılır; tüm yerel referanslara yeni ve ortak bir `?v=` sürümü yazılır. `tests/asset-versions.test.mjs` eksik ya da farklı sürümde CI'ı kırmızıya çevirir.

`firestore.rules` yalnızca GitHub Actions ile yayımlanır: `main`'e gelen değişiklikte önce testler çalışır, geçerse kurallar yayına alınır. Elle `firebase deploy` yapılırsa `scripts/guard-rules-deploy.mjs` yerel kural dosyası `origin/main` ile aynı değilse yayını durdurur. Ayrıntılar: `FIREBASE_SETUP.md`.

**Proje kuralları:** Tamamı `CLAUDE.md` dosyasındadır. Ölçülebilenleri `tests/project-rules.test.mjs` denetler; bir kural bozulursa site yayımlanmaz.

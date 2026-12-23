// Oyun Arası oyun kataloğu. Ana sayfa, öneriler, Profilim ve konum çubukları bu listeden çizilir.
// Yeni oyun eklemek için listeye bir satır ekle (sıra, ana sayfadaki sıradır):
//   id        benzersiz kısa ad (klasör adıyla aynı)
//   title     görünen ad
//   tagline   kısa açıklama
//   href      oyun sayfası
//   image     kapak görseli, assets/covers/ altında webp (kare; wide kutular 2:1)
//   category  aşağıdaki kategorilerden biri
//   search    aramada eşleşecek ek kelimeler
//   size      big (2×2) ya da wide (2×1); boş bırakılırsa tek kare
//   daily     true: her gün yeni bulmacası olan oyun (ana sayfadaki "Bugün" kartı, daily.js)
//   plain     true: kapağında oyunun adı yazmıyor; ana sayfa adı kapağın üstüne basar
//   friends   arkadaşla oynanabiliyorsa nasıl oynandığı ("Arkadaşınla oyna" kartı)
window.OYUN_ARASI_CATEGORIES = [
  { id: 'word', title: 'Kelime' },
  { id: 'puzzle', title: 'Bulmaca' },
  { id: 'table', title: 'Masa ve kart' },
  { id: 'action', title: 'Aksiyon' }
];
window.OYUN_ARASI_GAMES = [
  { id: 'harfane', title: 'Harfle', tagline: 'Günlük kelime bulmacası', href: 'games/harfane/', image: 'assets/covers/harfle.webp', category: 'word', search: 'harfle harfane kelime günlük tahmin türkçe', size: 'big', daily: true },
  { id: 'okey', title: 'Okey', tagline: 'Taşlarını diz, beş eli kazan', href: 'games/okey/', image: 'assets/covers/okey.webp', category: 'table', search: 'okey taş oyun türk klasik joker', size: 'big' },
  { id: '2048', title: '2048', tagline: 'Sayıları birleştir', href: 'games/2048/', image: 'assets/covers/2048.webp', category: 'puzzle', search: 'sayı birleştir', size: 'big' },
  { id: 'sudoku', title: 'Sudoku', tagline: 'Sayı bulmacası', href: 'games/sudoku/', image: 'assets/covers/sudoku.webp', category: 'puzzle', search: 'sayı' },
  { id: 'pisti', title: 'Pişti', tagline: 'Kartı yakala, piştiyi patlat', href: 'games/pisti/', image: 'assets/covers/pisti.webp', category: 'table', search: 'pişti pişti iskambil kart oyunu vale' },
  { id: 'tetris', title: 'Blok Düşür', tagline: 'Blokları diz', href: 'games/tetris/', image: 'assets/covers/blok-dusur.webp', category: 'puzzle', search: 'blok düşür satır düşen blok' },
  { id: 'tavla', title: 'Tavla', tagline: 'Zar at, pulları topla', href: 'games/tavla/', image: 'assets/covers/tavla.webp', category: 'table', search: 'tavla backgammon zar mars pul türk klasik', friends: 'Tek ekranda iki kişi' },
  { id: 'platform-macera', title: 'Zıpkın', tagline: 'Volkana Yolculuk · 24 bölüm', href: 'games/platform-macera/', image: 'assets/covers/zipkin.webp', category: 'action', search: 'zıpkın volkana yolculuk volkan platform zıpla macera koş koşu platformer dash duvar tırmanış zıp zıp', size: 'big' },
  { id: 'kelime-avi', title: 'Kelime Avı', tagline: 'Harflerden kelime', href: 'games/kelime-avi/', image: 'assets/covers/kelime-avi.webp', category: 'word', search: 'harf bulmaca kelime avı' },
  { id: 'mahjong', title: 'Mahjong', tagline: 'Eş taşları bul', href: 'games/mahjong/', image: 'assets/covers/mahjong.webp', category: 'puzzle', search: 'taş eşleştir mahjong solitaire' },
  { id: 'araba', title: 'Araba Yarışı', tagline: 'Engellerden kaç', href: 'games/araba/', image: 'assets/covers/araba.webp', category: 'action', search: 'yarış araba trafik' },
  { id: 'soliter', title: 'Solitaire', tagline: 'Kartları sırala', href: 'games/soliter/', image: 'assets/covers/soliter.webp', category: 'table', search: 'solitaire soliter kart klondike iskambil', size: 'wide' },
  { id: 'kelime-merdiveni', title: 'Kelime Merdiveni', tagline: 'Bir harf değiştir, hedefe ulaş', href: 'games/kelime-merdiveni/', image: 'assets/covers/kelime-merdiveni-v5.webp', category: 'word', search: 'kelime merdiveni harf değiştir ladder günlük bulmaca', daily: true },
  { id: 'uzay', title: '3D Uzay Avcısı', tagline: 'Lazerleri ateşle, galaksiyi koru', href: 'games/uzay/', image: 'assets/covers/uzay.webp', category: 'action', search: 'uzay savaş gemi galaksi 3d lazer asteroit', size: 'big', plain: true },
  { id: 'hafiza', title: 'Hafıza Kartları', tagline: 'Eş kartları bul', href: 'games/hafiza/', image: 'assets/covers/hafiza.webp', category: 'puzzle', search: 'eş bul' },
  { id: 'dort-tas', title: 'Dört Taş', tagline: 'Taşını bırak, dördünü sırala', href: 'games/dort-tas/', image: 'assets/covers/dort-tas.webp', category: 'table', search: 'dört taş dört bağla bağlantı oyunu arkadaş bot', friends: 'Çevrimiçi ya da tek ekran' },
  { id: 'mayin-tarlasi', title: 'Mayın Tarlası', tagline: 'Dikkat ve mantık', href: 'games/mayin-tarlasi/', image: 'assets/covers/mayin-tarlasi.webp', category: 'puzzle', search: 'minesweeper dikkat' },
  { id: 'parkur', title: '3D Parkur', tagline: 'Zıpla, kay, engelleri aş', href: 'games/parkur/', image: 'assets/covers/parkur.webp', category: 'action', search: 'parkur koşu çatı 3d altın koş koşucu', plain: true },
  { id: 'sekil', title: 'Şekil Birleştir', tagline: 'Parçaları yerleştir', href: 'games/sekil/', image: 'assets/covers/sekil.webp', category: 'puzzle', search: 'blok' },
  { id: 'xox', title: 'XOX', tagline: 'İki kişilik klasik', href: 'games/xox/', image: 'assets/covers/xox.webp', category: 'table', search: 'üç taş arkadaş iki kişi tic tac toe', friends: 'Tek ekranda iki kişi' },
  { id: 'balon-patlat', title: 'Balon Patlat', tagline: 'İşlemi çöz, dartı fırlat', href: 'games/balon-patlat/', image: 'assets/covers/balon-patlat.webp', category: 'puzzle', search: 'balon patlat toplama matematik dart sayı işlem hızlı' },
  { id: 'mini-golf', title: '3D Mini Golf', tagline: 'Nişan al, çek ve bırak', href: 'games/mini-golf/', image: 'assets/covers/mini-golf.webp', category: 'action', search: 'mini golf 3d spor top sapan delik par', plain: true },
  { id: 'blok-kirici', title: '3D Blok Kırıcı', tagline: 'Enerji topunu sektir, blokları kır', href: 'games/blok-kirici/', image: 'assets/covers/blok-kirici.webp', category: 'action', search: 'blok kırıcı tuğla kırma 3d neon raket', plain: true },
  { id: 'denge-topu', title: '3D Denge Topu', tagline: 'Yuvarlan, engellerden kaç, düşme', href: 'games/denge-topu/', image: 'assets/covers/denge-topu.webp', category: 'action', search: 'denge top bilye 3d refleks yuvarlan', plain: true }
];

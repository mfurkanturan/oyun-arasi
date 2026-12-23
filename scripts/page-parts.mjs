// Her sayfada aynı olan parçaların (başlık, konum çubuğu, alt bilgi) tek kaynağı.
//   npm run pages  → parçaları bütün sayfalara yazar. tests/site-header.test.mjs elle yapılan farkı yakalar.
// Sayfalar yine düz HTML'dir: site derleme adımı olmadan çalışır, bu betik yalnızca kopyaları eşit tutar.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const catalog = { window: {} };
vm.runInNewContext(readFileSync(new URL('../catalog.js', import.meta.url), 'utf8'), catalog);
export const GAMES = catalog.window.OYUN_ARASI_GAMES;
export const CATEGORIES = catalog.window.OYUN_ARASI_CATEGORIES;

const PAD = '<path d="M15 12h18c6.5 0 9.6 4 11 10.5l2 9.5c1.1 5.2-1.9 8.5-5.6 8.5-2.7 0-4.5-1.7-6.1-4.2L32.7 34H15.3l-1.6 2.3c-1.6 2.5-3.4 4.2-6.1 4.2-3.7 0-6.7-3.3-5.6-8.5l2-9.5C5.4 16 8.5 12 15 12z" fill="currentColor" /><path d="M13 20.5h3.4v3.8h3.8v3.4h-3.8v3.8H13v-3.8H9.2v-3.4H13z" fill="var(--hole, #fff)" /><g fill="var(--hole, #fff)"><circle cx="33.5" cy="21.5" r="2.3" /><circle cx="38" cy="26" r="2.3" /><circle cx="33.5" cy="30.5" r="2.3" /><circle cx="29" cy="26" r="2.3" /></g>';
const FRIENDS = '<g fill="currentColor"><circle cx="12" cy="6.5" r="3.2" /><circle cx="5" cy="9" r="2.5" /><circle cx="19" cy="9" r="2.5" /><path d="M6.5 19c0-3.6 2.4-6.3 5.5-6.3s5.5 2.7 5.5 6.3z" /><path d="M0.5 19c0-3 1.8-5.2 4.3-5.2 1 0 1.9.3 2.6.9C6.1 15.8 5.4 17.3 5.3 19z" /><path d="M23.5 19c0-3-1.8-5.2-4.3-5.2-1 0-1.9.3-2.6.9 1.3 1.1 2 2.6 2.1 4.3z" /></g>';
const TROPHY = '<path d="M6 3h12v2h3v2.5c0 3-2.2 5.2-5 5.5-.8 1.6-2 2.6-3 2.9V18h3v3H8v-3h3v-2.1c-1-.3-2.2-1.3-3-2.9-2.8-.3-5-2.5-5-5.5V5h3zm0 4H5v.5c0 1.5.9 2.8 2.2 3.3C6.4 9.6 6 8.3 6 7zm12 0c0 1.3-.4 2.6-1.2 3.8 1.3-.5 2.2-1.8 2.2-3.3V7z" fill="currentColor" />';
const SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>';
const ACCOUNT = '<div class="account-slot" data-account-root></div>';

export const rootOf = path => '../'.repeat(path.split('/').length - 1) || './';

// Harfle hesap alanında kendi giriş düğmesini taşır; `account` onu korur.
export const header = (root, account = ACCOUNT) => `<header class="site-header">
      <a class="brand" href="${root}" aria-label="Oyun Arası ana sayfa"><svg class="brand-icon" viewBox="0 0 48 48" aria-hidden="true">${PAD}</svg><span class="logo-word">OYUN<span>ARASI</span></span></a>
      <form class="site-search" action="${root}" role="search">${SEARCH}<input id="game-search" name="q" type="search" placeholder="Oyun ara" autocomplete="off" aria-label="Oyunlarda ara" /></form>
      <nav class="site-nav" aria-label="Ana gezinme">
        <a class="search-link" href="${root}?ara" aria-label="Oyun ara">${SEARCH}</a>
        <a class="nav-link" href="${root}?kategori=friends#tum-oyunlar"><svg viewBox="0 0 24 24" aria-hidden="true">${FRIENDS}</svg><span>Arkadaşınla oyna</span></a>
        <a class="nav-link" href="${root}rekorlarim/"><svg viewBox="0 0 24 24" aria-hidden="true">${TROPHY}</svg><span>Profilim</span></a>
        ${account}
      </nav>
    </header>`;

export const footer = root => `<footer class="footer"><a href="${root}" aria-label="Oyun Arası ana sayfa"><span class="logo-word">OYUN<span>ARASI</span></span></a><span>Biraz oyna, iyi hisset.</span></footer>`;

export function crumbs(root, id) {
  const game = GAMES.find(item => item.id === id);
  const category = CATEGORIES.find(item => item.id === game.category);
  return `<nav class="crumbs" aria-label="Sayfa konumu"><a href="${root}">Oyunlar</a><span aria-hidden="true">›</span><a href="${root}?kategori=${category.id}#tum-oyunlar">${category.title}</a><span aria-hidden="true">›</span><span aria-current="page">${game.title}</span></nav>`;
}

export function applyParts(path, source) {
  const windows = source.includes('\r\n');
  const root = rootOf(path);
  const gameId = path.match(/^games\/([^/]+)\//)?.[1];
  let html = source.replaceAll('\r\n', '\n')
    .replace(/<header class="site-header">[\s\S]*?<\/header>/, old => header(root, old.match(/<div class="account-slot"><button[\s\S]*?<\/div>/)?.[0]))
    .replace(/<footer class="footer">[\s\S]*?<\/footer>/, () => footer(root));
  if (gameId) html = html.replace(/<nav class="crumbs"[\s\S]*?<\/nav>/, () => crumbs(root, gameId));
  return windows ? html.replaceAll('\n', '\r\n') : html;
}

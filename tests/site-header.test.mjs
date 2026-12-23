// Ortak sayfa parçaları: başlık, konum çubuğu ve alt bilgi her sayfada scripts/page-parts.mjs'teki kaynakla aynıdır.
// Fark çıkarsa `npm run pages` yeniden yazar. Harfle hesap alanında kendi giriş düğmesini taşır.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { applyParts } from '../scripts/page-parts.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const games = readdirSync(new URL('../games/', import.meta.url), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => `games/${entry.name}/index.html`);
const pages = ['index.html', 'rekorlarim/index.html', 'gizlilik/index.html', 'cerezler/index.html', ...games];

test('her sayfada tek ve aynı başlık var', () => {
  for (const page of pages) {
    const html = read(page);
    assert.equal(html.match(/<header\b/g)?.length, 1, `${page}: tek bir <header> olmalı`);
    assert.match(html, /<body[^>]*>\s*<header class="site-header">/, `${page}: başlık <body>'nin ilk öğesi olmalı`);
    assert.ok(applyParts(page, html) === html, `${page}: ortak parça elle değiştirilmiş; npm run pages çalıştır`);
    const styles = [...html.matchAll(/<link rel="stylesheet" href="[^"]*?([\w-]+\.css)\?v=/g)].map(match => match[1]);
    assert.equal(styles[0], 'tokens.css', `${page}: tasarım seti ilk yüklenen stil olmalı`);
    assert.ok(styles.includes('site-header.css'), `${page}: site-header.css yüklenmiyor`);
  }
});

test('başlık logoyu, aramayı, iki menü bağlantısını ve hesap alanını içeriyor', () => {
  const header = read('index.html').match(/<header class="site-header">[\s\S]*?<\/header>/)[0];
  assert.match(header, /class="brand-icon"/);
  assert.match(header, /<form class="site-search"[^>]*>[\s\S]*id="game-search"/);
  assert.match(header, />Arkadaşınla oyna</);
  assert.match(header, /href="[^"]*rekorlarim\/"[\s\S]*>Profilim</);
  assert.match(header, /data-account-root/);
  assert.match(read('games/harfane/index.html'), /<div class="account-slot"><button class="account-button" id="auth-button"/);
});

test('başlık stilleri yalnızca site-header.css dosyasında', () => {
  for (const file of ['styles.css', 'game-shell.css', 'play-page.css', 'rekorlarim/styles.css']) {
    assert.ok(!/\.(?:site-search|nav-link|topbar)(?![\w-])/.test(read(file)), `${file}: başlık stili site-header.css dışında tanımlanmış`);
  }
});

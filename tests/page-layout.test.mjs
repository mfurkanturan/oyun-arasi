// Sayfa düzeni: katalog, günlük kart, oyun sayfası iskeleti ve panel renkleri.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import sharp from 'sharp';
import { DAILY_IDS, dailyLabel, dailyStatus } from '../daily.js';
import { pickRelated } from '../game-related.js';
import { CATEGORIES, GAMES } from '../scripts/page-parts.mjs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const games = Array.from(GAMES, game => ({ ...game }));

test('her oyun tek ve tanımlı bir kategoride; her kategoride oyun var', () => {
  const ids = Array.from(CATEGORIES, category => category.id);
  assert.deepEqual(games.filter(game => !ids.includes(game.category)).map(game => game.id), []);
  assert.deepEqual(ids.filter(id => !games.some(game => game.category === id)), []);
  assert.deepEqual(games.filter(game => game.daily).map(game => game.id).sort(), [...DAILY_IDS].sort());
});

test('eski kategori bağlantıları var olan bir kategoriye gidiyor', () => {
  const old = Function(`return ${read('home.js').match(/const OLD_FILTERS = (\{[^}]*\});/)[1]}`)();
  assert.deepEqual(Object.keys(old).sort(), ['classic', 'logic', 'number']);
  for (const target of Object.values(old)) assert.ok(Array.from(CATEGORIES).some(category => category.id === target), target);
});

test('oyun sayfası: önce oyun, sonra bilgiler ve öneriler; tek başlık', () => {
  for (const { id } of games) {
    const html = read(`games/${id}/index.html`);
    const order = ['class="play-panel"', 'class="game-details"', 'class="crumbs"', 'id="how-card"', 'class="shortcuts"', 'class="goal-card"', 'class="more-card"'].map(part => html.indexOf(part));
    assert.ok(order.every((at, index) => at > 0 && (index === 0 || at > order[index - 1])), `${id}: bölüm sırası ${order}`);
    assert.equal(html.match(/<h1\b/g).length, 1, `${id}: tek <h1>`);
  }
});

test('günlük durum: yeni, yarım, çözülmüş; dünkü kayıt bugüne sayılmaz', () => {
  const now = new Date(2026, 11, 23, 10);
  const status = (id, data) => dailyStatus(id, key => data[key] ?? null, now);
  for (const id of DAILY_IDS) assert.deepEqual(status(id, {}), { done: false, won: false, started: status(id, {}).started, streak: 0 });
  assert.equal(dailyLabel(status('harfane', {})), 'Yeni bulmaca hazır');
  assert.equal(dailyLabel(status('kelime-merdiveni', {})), 'Yeni bulmaca hazır');

  const stats = { daily: { played: 4, wins: 4, streak: 4, best: 4, lastPlayedDate: '2026-12-22' } };
  const yesterday = status('harfane', { 'harfane-state-v2-daily': { date: '2026-12-22', gameOver: true, won: true, guesses: ['KALEM'] }, 'harfane-state-v2-statistics': stats });
  assert.equal(yesterday.done, false);
  assert.equal(yesterday.streak, 4);
  const won = status('harfane', { 'harfane-state-v2-daily': { date: '2026-12-23', gameOver: true, won: true, guesses: ['KALEM'] } });
  assert.equal(dailyLabel(won), 'Bugünkünü çözdün');
  assert.equal(dailyLabel(status('harfane', { 'harfane-state-v2-daily': { date: '2026-12-23', guesses: ['KALEM'] } })), 'Yarım kaldı, devam et');

  const ladder = (game, records = {}, lastDailyDate = '') => status('kelime-merdiveni', { 'oyunarasi-kelime-merdiveni-v1': { dailyGames: { '2026-12-23': game }, records, lastDailyDate } });
  assert.equal(ladder({ status: 'won', path: ['a', 'b'] }, { dailyStreak: 3 }, '2026-12-23').streak, 3);
  assert.equal(ladder({ status: 'revealed', path: ['a'] }).won, false);
  assert.equal(ladder(undefined, { dailyStreak: 9 }, '2026-12-20').streak, 0);
});

test('bozuk günlük kaydı ana sayfayı çökertmez', () => {
  for (const id of DAILY_IDS) for (const bad of ['metin', 5, [], { dailyGames: 1, records: null, daily: 'x' }]) {
    assert.equal(dailyStatus(id, () => bad).streak, 0);
  }
});

test('öneriler oyunun kendisini içermez, önce aynı kategori gelir', () => {
  const picked = pickRelated(games, 'uzay', 6, () => 0.5);
  assert.equal(picked.length, 6);
  assert.ok(picked.every(game => game.id !== 'uzay' && game.category === 'action'));
});

// Panelde beyaz ve sarı yazı var; sarı daha koyu olduğu için ölçüt odur.
test('oyun panelinin zemini üstündeki yazıyı okutacak kadar koyu', () => {
  const luminance = hex => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255)
    .map(value => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
  const yellow = luminance('#fecf40') + 0.05;
  const weak = games.filter(({ id }) => {
    const frame = read(`games/${id}/styles.css`).match(/--frame:\s*(#[0-9a-f]{6})/i)?.[1] || '#10264b';
    return yellow / (luminance(frame) + 0.05) < 4.5;
  });
  assert.deepEqual(weak.map(game => game.id), []);
});

test('panel yazıları telefonda koyu renge dönmüyor', () => {
  for (const { id } of games) {
    assert.ok(!/\.(progress-label|theme-label|play-record|status)[^{}]*\{ color: var\(--(ink|muted|accent)\)/.test(read(`games/${id}/styles.css`)), id);
  }
});

test('sığdırma hem sayfada hem tam ekranda aynı sınıfı kullanıyor', () => {
  assert.match(read('game-fit.js'), /classList\.add\('is-fitted'\)/);
  assert.match(read('play-page.css'), /\.play-panel\.is-fitted:not\(\.is-fullscreen\) \{ min-height/);
  for (const { id } of games) {
    const own = read(`games/${id}/styles.css`) + read(`games/${id}/script.js`);
    assert.ok(own.includes('is-fitted'), `${id}: sığdırılmış düzen kuralı yok`);
    assert.ok(!own.includes('is-fullscreen'), `${id}: tahta kuralı is-fitted altında olmalı`);
  }
});

test('ana sayfa: geçersiz kategori sayfayı kaydırmıyor, süzme sayfayı yana oynatmıyor', () => {
  assert.match(read('home.js'), /if \(params\.get\('q'\) \|\| known\)/);
  assert.match(read('styles.css'), /^html \{ scrollbar-gutter: stable; \}/m);
});

test('kapaklar köşelere kadar dolu; yuvarlak köşeyi yalnızca sayfa verir', async () => {
  for (const { id, image } of games) {
    const { data, info } = await sharp(readFileSync(new URL(`../${image}`, import.meta.url))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const last = info.width * info.height * 4 - 1;
    for (const at of [3, info.width * 4 - 1, last - info.width * 4 + 4, last]) assert.ok(data[at] > 250, `${id}: köşesi saydam`);
  }
});

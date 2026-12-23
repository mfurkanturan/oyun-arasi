// Profilim sayfasındaki rekorlar: gerçek records.js hesabı.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const stored = {};
globalThis.localStorage = { getItem: key => stored[key] ?? null };
const { recordsFor } = await import('../rekorlarim/records.js');
const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

// Yeni hesaba yazılan başlangıç istatistikleri firebase-client.js'ten okunur; yeni oyun eklenince test de görür.
const client = read('firebase-client.js');
const empty = vm.runInNewContext(`${client.match(/const EMPTY_BY_LEVEL = .*;/)[0]}\n(${client.match(/EMPTY_GAME_STATS = Object\.freeze\((\{[\s\S]*?\n\})\);/)[1]})`);
const catalog = { window: {} };
vm.runInNewContext(read('catalog.js'), catalog);
const ids = Array.from(catalog.window.OYUN_ARASI_GAMES, game => game.id);

test('her oyunun gösterilecek rekor alanı var', () => {
  assert.deepEqual(ids.filter(id => !recordsFor(id).rows.length), []);
});

test('hiç oynamamış yeni üyede rekor görünmez', () => {
  assert.deepEqual(ids.filter(id => recordsFor(id, empty).hasAny), []);
});

test('oynanan oyun rekor olarak sayılır', () => {
  assert.equal(recordsFor('uzay', { ...empty, uzay: { bestScore: 50, bestWave: 1 } }).hasAny, true);
  assert.equal(recordsFor('platform-macera', { 'platform-macera': { furthestLevel: 2, completedLevels: 1 } }).hasAny, true);
});

test('cihaz ve hesap kaydından iyi olan gösterilir: skorda büyük, sürede küçük', () => {
  stored['oyunarasi-2048-v1'] = JSON.stringify({ best: 900 });
  stored['oyunarasi-sudoku-v1'] = JSON.stringify({ records: { easy: 65000 } });
  const text = (id, label, stats) => recordsFor(id, stats).rows.find(row => row.label === label).text;
  assert.equal(text('2048', 'En iyi skor', { 2048: { bestScore: 400 } }), '900');
  assert.equal(text('2048', 'En iyi skor', { 2048: { bestScore: 1200 } }), '1.200');
  assert.equal(text('sudoku', 'Kolay', { sudoku: { easy: { bestMs: 90000 } } }), '01:05');
});

test('bozuk yerel kayıt sayfayı çökertmez', () => {
  stored['oyunarasi-tetris-v1'] = '{bozuk';
  assert.equal(recordsFor('tetris').hasAny, false);
});

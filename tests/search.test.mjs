// Ana sayfadaki canlı arama: eşleştirme gerçek katalogla sınanır (game-search.js, tarayıcı betiği).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const window = {};
for (const file of ['catalog.js', 'game-search.js']) vm.runInNewContext(read(file), { window });
const { find, matches, textOf, move } = window.OyunArasiSearch;
const games = window.OYUN_ARASI_GAMES;
const ids = (query, limit) => Array.from(find(games, query, limit), game => game.id);

test('her oyun kendi adıyla, büyük ve küçük harfle bulunur', () => {
  for (const game of games) {
    assert.ok(ids(game.title).includes(game.id), game.title);
    assert.ok(ids(game.title.toLocaleUpperCase('tr-TR')).includes(game.id), `${game.title} büyük harfle`);
  }
});

test('Türkçe İ ve I ayrımı doğru, baştaki ve sondaki boşluk önemsiz', () => {
  assert.ok(ids('PİŞTİ').includes('pisti'));
  assert.ok(ids('  KIRICI ').includes('blok-kirici'));
});

test('boş arama öneri göstermez, anlamsız arama sonuç vermez', () => {
  assert.deepEqual(ids(''), []);
  assert.deepEqual(ids('   '), []);
  assert.deepEqual(ids('qqqxxx'), []);
});

test('öneri sayısı sınırı aşmaz ve katalog sırası korunur', () => {
  const all = ids('3d');
  assert.ok(all.length >= 5);
  assert.deepEqual(ids('3d', 4), all.slice(0, 4));
});

test('öneri kutusu ile oyun listesi aynı sonucu verir', () => {
  for (const query of ['zar', 'kart', 'blok', 'engel', 'sırala', 'kelime']) {
    assert.deepEqual(ids(query), Array.from(games).filter(game => matches(textOf(game), query)).map(game => game.id), query);
  }
  const home = read('home.js');
  assert.match(home, /tile\.dataset\.search = search\.textOf\(game\)/);
  assert.match(home, /search\.matches\(card\.dataset\.search, query\)/);
});

test('ok tuşları listenin sonunda başa, başında sona döner', () => {
  assert.deepEqual([move(0, 1, 4), move(3, 1, 4), move(0, -1, 4), move(0, 1, 1)], [1, 0, 3, 0]);
  assert.equal(move(-1, 1, 0), -1);
});

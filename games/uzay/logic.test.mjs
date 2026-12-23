import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, steer, shoot, start, pause, step, SHIP_BOUNDS } from './logic.js';

test('yeni uzay oyunu 3 kalkanla başlar', () => {
  const game = createGame();
  assert.equal(game.status, 'ready');
  assert.equal(game.ship.shields, 3);
  assert.equal(game.score, 0);
  assert.equal(game.kills, 0);
  assert.equal(game.wave, 1);
});

test('gemi ekran sınırlarını aşamaz', () => {
  let game = start(createGame());
  game = steer(game, 100, 100);
  assert.equal(game.ship.targetX, SHIP_BOUNDS.maxX);
  assert.equal(game.ship.targetY, SHIP_BOUNDS.maxY);

  game = steer(game, -200, -200);
  assert.equal(game.ship.targetX, SHIP_BOUNDS.minX);
  assert.equal(game.ship.targetY, SHIP_BOUNDS.minY);
});

test('ateş çift plazma lazeri üretir', () => {
  let game = start(createGame());
  game = shoot(game);
  assert.equal(game.lasers.length, 2);
  assert.ok(game.fireCooldown > 0);
  assert.ok(game.lasers[0].x < game.lasers[1].x); // sol ve sağ namlu
});

test('lazer düşmana çarpınca hasar verir ve imha eder', () => {
  let game = start(createGame());
  game.enemies = [{ id: 1, x: 0, y: 0, z: 20, type: 'drone', hp: 1, maxHp: 1, radius: 1, points: 50 }];
  game.lasers = [{ id: 99, x: 0, y: 0, z: 18 }];

  game = step(game, 0.05);

  assert.equal(game.kills, 1);
  assert.equal(game.score, 50);
  assert.equal(game.enemies.length, 0);
  assert.ok(game.explosions.length > 0);
});

test('gemiye düşman çarpınca kalkan 1 azalır ve geçici dokunulmazlık alır', () => {
  let game = start(createGame());
  game.ship.x = 0;
  game.ship.y = 0;
  game.enemies = [{ id: 1, x: 0, y: 0, z: 0.5, type: 'asteroid', hp: 2, radius: 1, points: 75 }];

  game = step(game, 0.05);

  assert.equal(game.ship.shields, 2);
  assert.ok(game.ship.invulnerableTimer > 0);
  assert.equal(game.status, 'running');
});

test('kalkanlar bitince oyun sona erer', () => {
  let game = start(createGame());
  game.ship.shields = 1;
  game.ship.invulnerableTimer = 0;
  game.enemies = [{ id: 1, x: 0, y: 0, z: 0.5, type: 'asteroid', hp: 2, radius: 1, points: 75 }];

  game = step(game, 0.05);

  assert.equal(game.ship.shields, 0);
  assert.equal(game.status, 'over');
});

test('yeterli düşman vurulunca dalga seviyesi artar', () => {
  let game = start(createGame());
  game.kills = 15;
  game = step(game, 0.05);
  assert.equal(game.wave, 2);

  game.kills = 30;
  game = step(game, 0.05);
  assert.equal(game.wave, 3);
});

test('mola uzay boşluğunu dondurur', () => {
  let game = start(createGame());
  game = pause(game);
  assert.equal(game.status, 'paused');
  const d = game.distance;
  game = step(game, 0.1);
  assert.equal(game.distance, d);
});

test('aynı tohum aynı düşmanları üretir', () => {
  const play = () => {
    let game = start(createGame(77));
    for (let i = 0; i < 600; i++) game = step(game, 1 / 60);
    return game.enemies;
  };
  assert.ok(play().length > 0);
  assert.deepEqual(play(), play());
});

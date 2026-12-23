import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, nextLevel, steerPaddle, launchBall, step, pause, TUNNEL } from './logic.js';

test('yeni blok kırıcı 3 can ve blok gridiyle başlar', () => {
  const game = createGame();
  assert.equal(game.status, 'ready');
  assert.equal(game.lives, 3);
  assert.equal(game.balls.length, 1);
  assert.equal(game.balls[0].isAttached, true);
  assert.ok(game.blocks.length >= 20);
});

test('raket tünel sınırları içinde hareket eder', () => {
  let game = createGame();
  game = steerPaddle(game, 100, 0);
  assert.ok(game.paddle.x < TUNNEL.maxX);

  game = steerPaddle(game, -100, 0);
  assert.ok(game.paddle.x > TUNNEL.minX);
});

test('topu fırlatmak topa ileri doğru hız kazandırır', () => {
  let game = createGame();
  game = launchBall(game);
  assert.equal(game.status, 'running');
  assert.equal(game.balls[0].isAttached, false);
  assert.ok(game.balls[0].vz > 0);
});

test('top tünel yan duvarlarından geri seker', () => {
  let game = createGame();
  game = launchBall(game);
  game.balls[0].x = TUNNEL.maxX - 0.1;
  game.balls[0].vx = 5;

  game = step(game, 0.05);

  assert.ok(game.balls[0].vx < 0);
});

test('top bloğa çarpınca hasar verir, bloğu siler ve skor artar', () => {
  let game = createGame();
  game = launchBall(game);
  const block = game.blocks[0];

  // Topu bloğun hemen önüne koy
  game.balls[0].x = block.x;
  game.balls[0].y = block.y;
  game.balls[0].z = block.z - 0.3;
  game.balls[0].vz = 15;

  const initialCount = game.blocks.length;
  game = step(game, 0.05);

  assert.ok(game.score > 0);
  assert.equal(game.blocks.length, initialCount - 1);
  assert.ok(game.balls[0].vz < 0); // sekti
});

test('top raketin arkasına düşünce can 1 azalır', () => {
  let game = createGame();
  game = launchBall(game);
  // Topu raketin arkasına doğru uçur
  game.balls[0].z = 0.2;
  game.balls[0].vz = -15;

  game = step(game, 0.05);

  assert.equal(game.lives, 2);
  assert.equal(game.balls.length, 1);
  assert.equal(game.balls[0].isAttached, true);
});

test('canlar bitince oyun sona erer', () => {
  let game = createGame();
  game.lives = 1;
  game = launchBall(game);
  game.balls[0].z = 0.2;
  game.balls[0].vz = -15;

  game = step(game, 0.05);

  assert.equal(game.lives, 0);
  assert.equal(game.status, 'over');
});

test('bütün bloklar kırılınca bölüm kazanılır', () => {
  let game = createGame();
  game.blocks = [{ id: 99, x: 0, y: 0, z: 20, w: 1, h: 1, d: 1, hp: 1, color: 0xff0000, points: 50 }];
  game = launchBall(game);
  game.balls[0].x = 0;
  game.balls[0].y = 0;
  game.balls[0].z = 19.8;
  game.balls[0].vz = 10;

  game = step(game, 0.05);

  assert.equal(game.blocks.length, 0);
  assert.equal(game.status, 'won');
});

test('sonraki bölüm puanı ve kalan canı korur', () => {
  const next = nextLevel({ ...createGame(), score: 960, lives: 2 });
  assert.equal(next.level, 2);
  assert.equal(next.score, 960);
  assert.equal(next.lives, 2);
  assert.equal(next.status, 'ready');
});

test('fırlatma yönü verilen rastgelelikle belirlenir ve adım önceki durumu değiştirmez', () => {
  assert.equal(launchBall(createGame(), () => 0.5).balls[0].vx, 0);
  const game = launchBall(createGame(2), () => 0.5);
  const block = game.blocks[0];
  Object.assign(game.balls[0], { x: block.x, y: block.y, z: block.z - 0.3, vz: 15 });
  step(game, 0.01);
  assert.equal(block.hp, 2);
});

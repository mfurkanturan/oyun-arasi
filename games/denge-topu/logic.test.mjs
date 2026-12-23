import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, steer, start, pause, step, BALL_RADIUS } from './logic.js';

test('yeni denge topu hazır başlar ve platformun üstündedir', () => {
  const game = createGame();
  assert.equal(game.status, 'ready');
  assert.equal(game.ball.y, BALL_RADIUS);
  assert.equal(game.score, 0);
  assert.equal(game.gems, 0);
  assert.ok(game.tracks.length >= 4);
});

test('direksiyon topu sağa ve sola yönlendirir', () => {
  let game = start(createGame());
  game = steer(game, 1);
  assert.ok(game.ball.vx > 0);
  assert.ok(game.ball.tilt > 0);

  game = steer(game, -2);
  assert.ok(game.ball.vx < 0);
  assert.ok(game.ball.tilt < 0);
});

test('top platformun üstünde kaldıkça güvenle ilerler', () => {
  let game = start(createGame(123));
  for (let i = 0; i < 20; i++) {
    game = step(game, 0.05);
  }
  assert.equal(game.status, 'running');
  assert.ok(game.distance > 0);
  assert.equal(game.ball.isGrounded, true);
});

test('platformdan kenara düşen top uçuruma yuvarlanıp oyunu bitirir', () => {
  let game = start(createGame(123));
  // Topu platformun çok dışına fırlat
  game.ball.x = 25;
  for (let i = 0; i < 40; i++) {
    game = step(game, 0.05);
    if (game.status === 'over') break;
  }
  assert.equal(game.status, 'over');
});

test('kırmızı engele çarpan top oyunu bitirir', () => {
  let game = start(createGame(123));
  // Topun önüne bir engel koy
  game.tracks[0].obstacles = [{
    id: 999,
    x: 0,
    y: BALL_RADIUS,
    z: 10,
    radius: 0.6
  }];

  // İlerlet ve çarpış
  for (let i = 0; i < 20; i++) {
    game = step(game, 0.05);
    if (game.status === 'over') break;
  }
  assert.equal(game.status, 'over');
});

test('elmas toplanınca skor ve elmas sayısı artar', () => {
  let game = start(createGame(123));
  game.tracks[0].gems = [{
    id: 888,
    x: 0,
    y: BALL_RADIUS + 0.4,
    z: 6
  }];

  for (let i = 0; i < 15; i++) {
    game = step(game, 0.05);
  }
  assert.equal(game.gems, 1);
  assert.ok(game.score >= 10);
});

test('elmas toplamak önceki durumu değiştirmez', () => {
  const game = start(createGame());
  game.tracks[0].gems.push({ id: 999, x: 0, y: 0.9, z: 0.3 });
  const before = structuredClone(game);
  assert.equal(step(game, 1 / 120).gems, 1);
  assert.deepEqual(game, before);
});

test('mesafe arttıkça hız ivmelenerek artar', () => {
  let game = start(createGame(123));
  const initSpeed = game.speed;
  for (let i = 0; i < 100; i++) {
    game = step(game, 0.05);
  }
  assert.ok(game.speed > initSpeed);
});

test('mola topu dondurur', () => {
  let game = start(createGame());
  game = pause(game);
  assert.equal(game.status, 'paused');
  const z = game.ball.z;
  game = step(game, 0.1);
  assert.equal(game.ball.z, z);
});

test('basılı yön tuşu her kare hızında aynı yana kaymayı verir', () => {
  const slide = fps => {
    let game = start(createGame(123));
    for (let i = 0; i < fps / 10; i++) game = step(game, 1 / fps, { steer: 1 });
    return game.ball.vx;
  };
  assert.ok(Math.abs(slide(60) - slide(240)) < 1e-6);
});

test('üretilen yol geçilebilir: önüne bakan basit bir sürücü 20 tohumda 1500 metreyi aşar', () => {
  for (let seed = 1; seed <= 20; seed++) {
    let game = start(createGame(seed * 7919));
    while (game.status === 'running' && game.distance < 1500) {
      const { ball } = game;
      const under = z => game.tracks.find(track => z >= track.z && z <= track.z + track.length + 0.5) ?? game.tracks.at(-1);
      const here = under(ball.z);
      const ahead = under(ball.z + 9);
      const threat = game.tracks.flatMap(track => track.obstacles).filter(o => o.z > ball.z - 1 && o.z < ball.z + 26).sort((p, q) => p.z - q.z)[0];
      let target = ahead.x;
      if (threat) {
        const home = under(threat.z);
        target = threat.x + (threat.x > home.x ? -1.8 : 1.8);
      }
      // Hem bastığı hem de birazdan geçeceği platformun üstünde kalır.
      const low = Math.max(...[here, ahead].map(track => track.x - track.width / 2 + 0.3));
      const high = Math.min(...[here, ahead].map(track => track.x + track.width / 2 - 0.3));
      target = Math.max(low, Math.min(high, target));
      game = step(game, 1 / 60, { targetX: target });
    }
    assert.ok(game.distance >= 1500, `tohum ${seed * 7919}: ${Math.floor(game.distance)} m (${game.ball.y < 0 ? 'düştü' : 'çarptı'})`);
  }
});

test('yuvarlanma sesi top durunca sıfırlanır, sürünce geri gelir', async () => {
  const param = () => ({ value: 0, setValueAtTime(value) { this.value = value; } });
  globalThis.window = { AudioContext: class {
    constructor() { Object.assign(this, { currentTime: 0, state: 'running', destination: {} }); }
    createOscillator() { return { frequency: param(), connect() {}, start() {} }; }
    createGain() { return { gain: param(), connect() {} }; }
  } };
  const { audio } = await import('./audio.js');
  audio.updateRolling(25, true);
  assert.ok(audio.rollGain.gain.value > 0);
  audio.updateRolling(0, false);
  assert.equal(audio.rollGain.gain.value, 0);
  audio.updateRolling(25, true);
  assert.ok(audio.rollGain.gain.value > 0);
});

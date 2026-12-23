import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createGame, start, pause, shoot, step, nextHole, aimFromDrag, turnAim, HOLES, BALL_RADIUS } from './logic.js';

test('yeni mini golf oyunu 1. delikten 0 vuruşla başlar', () => {
  const game = createGame();
  assert.equal(game.status, 'ready');
  assert.equal(game.holeIndex, 0);
  assert.equal(game.strokes, 0);
  assert.equal(game.totalStrokes, 0);
  assert.equal(game.ball.y, BALL_RADIUS);
});

test('vuruş yapmak topa hız kazandırır ve vuruş sayısını 1 artırır', () => {
  let game = start(createGame());
  game = shoot(game, Math.PI / 2, 10);
  assert.equal(game.status, 'rolling');
  assert.equal(game.strokes, 1);
  assert.ok(game.ball.vz > 0);
});

test('mola sırasında yuvarlanan top donar ve devam edince vuruşuna kaldığı yerden devam eder', () => {
  let game = start(createGame());
  game = shoot(game, Math.PI / 2, 10);
  game = step(game, 0.1);
  const ballAtPause = { ...game.ball };
  game = pause(game);
  assert.equal(game.status, 'paused');
  game = step(game, 5);
  assert.deepEqual(game.ball, ballAtPause);
  game = pause(game);
  assert.equal(game.status, 'rolling');
  game = step(game, 0.05);
  assert.notEqual(game.ball.z, ballAtPause.z);
});

test('delik geçiş kartı açıkken mola delik ilerlemesini bekletir', () => {
  let game = { ...createGame(), status: 'holed' };
  game = pause(game);
  assert.equal(game.status, 'paused');
  assert.equal(game.pausedFrom, 'holed');
  game = pause(game);
  assert.equal(game.status, 'holed');
});

test('top çim zeminde sürtünmeyle yavaşlar ve durur', () => {
  let game = start(createGame());
  game = shoot(game, Math.PI / 2, 5);

  for (let i = 0; i < 120; i++) {
    game = step(game, 0.05);
    if (game.status === 'aiming') break;
  }

  assert.equal(game.status, 'aiming');
  assert.equal(game.ball.vz, 0);
  assert.ok(game.ball.z > HOLES[0].tee.z);
});

test('top saha kenar duvarından geri seker', () => {
  let game = start(createGame());
  // Doğrudan sağ duvara doğru fırlat
  game = shoot(game, 0, 6); // açı 0: pozitif X yönü
  let bounced = false;

  for (let i = 0; i < 20; i++) {
    game = step(game, 0.05);
    if (game.ball.vx < 0) {
      bounced = true;
      break;
    }
  }
  assert.ok(bounced, 'Top duvardan geri sekmedi');
});

test('top deliğe girdiğinde holed durumuna geçer', () => {
  let game = start(createGame());
  // Topu deliğin hemen yanına koy ve hafifçe it
  game.ball.x = game.currentHole.hole.x;
  game.ball.z = game.currentHole.hole.z - 0.5;
  game = shoot(game, Math.PI / 2, 2);

  for (let i = 0; i < 15; i++) {
    game = step(game, 0.05);
    if (game.status === 'holed') break;
  }

  assert.equal(game.status, 'holed');
});

test('sonraki deliğe geçildiğinde delik numarası artar ve top başlama noktasına gelir', () => {
  let game = start(createGame());
  game.strokes = 2;
  game = nextHole(game);

  assert.equal(game.holeIndex, 1);
  assert.equal(game.strokes, 0);
  assert.equal(game.totalStrokes, 2);
  assert.equal(game.ball.x, HOLES[1].tee.x);
  assert.equal(game.ball.z, HOLES[1].tee.z);
});

test('bütün delikler bitince oyun sona erer', () => {
  let game = start(createGame());
  for (let i = 0; i < HOLES.length; i++) {
    game.strokes = 3;
    game = nextHole(game);
  }

  assert.equal(game.status, 'over');
  assert.equal(game.totalStrokes, HOLES.length * 3);
});

test('oyun bitince son deliğin vuruşları iki kez sayılmaz', () => {
  let game = start(createGame());
  for (let i = 0; i < HOLES.length; i += 1) game = nextHole({ ...game, strokes: 3, status: 'holed' });
  assert.equal(game.status, 'over');
  assert.equal(game.totalStrokes + game.strokes, HOLES.length * 3);
});

test('sapan: aşağı çekince ileri, sola çekince ekranda sağa vurulur', () => {
  const back = aimFromDrag(0, 100);
  assert.ok(Math.sin(back.angle) > 0.99);
  // Ekranın sağı dünyanın −X yönüdür.
  assert.ok(Math.cos(aimFromDrag(-100, 0).angle) < -0.99);
  assert.ok(Math.cos(turnAim(Math.PI / 2, 1)) < 0);
  assert.equal(aimFromDrag(0, 5000).power, 22);
});

test('her delik par sayısının iki fazlası vuruşta tamamlanabilir', () => {
  for (let index = 0; index < HOLES.length; index++) {
    const course = HOLES[index];
    const first = { ...start(createGame()), holeIndex: index, currentHole: course };
    let positions = [{ x: course.tee.x, z: course.tee.z }];
    let solved = false;
    for (let shot = 0; shot < course.par + 2 && !solved; shot++) {
      const reached = [];
      for (const from of positions) {
        for (let a = 0; a < 24 && !solved; a++) for (const power of [5, 9, 14]) {
          let game = shoot({ ...first, ball: { ...first.ball, ...from } }, (a / 24) * Math.PI * 2, power);
          for (let i = 0; i < 1200 && game.status === 'rolling'; i++) game = step(game, 1 / 60);
          if (game.status === 'holed') { solved = true; break; }
          reached.push({ x: game.ball.x, z: game.ball.z });
        }
      }
      const distance = point => Math.hypot(point.x - course.hole.x, point.z - course.hole.z);
      positions = reached.sort((a, b) => distance(a) - distance(b)).slice(0, 6);
    }
    assert.ok(solved, `${course.name} tamamlanamadı`);
  }
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFixedStep, isTyping, mergeBest, smoothing, createShared } from '../game-runtime.js';

test('sabit adım: aynı süre her kare hızında aynı sayıda adım atar', () => {
  const run = fps => {
    const loop = createFixedStep();
    let steps = 0;
    for (let frame = 0; frame < fps * 2; frame += 1) steps += loop.advance(1 / fps, () => {});
    return steps;
  };
  for (const fps of [30, 60, 120, 144, 240]) assert.ok(Math.abs(run(fps) - 240) <= 1, `${fps} fps: ${run(fps)} adım`);
});

test('sabit adım: uzun donma sonrası oyun ileri sıçramaz', () => {
  assert.ok(createFixedStep().advance(30, () => {}) <= 12);
});

test('yumuşatma kare hızından bağımsızdır', () => {
  const approach = fps => {
    let value = 0;
    for (let frame = 0; frame < fps; frame += 1) value += (1 - value) * smoothing(0.05, 1 / fps);
    return value;
  };
  assert.ok(Math.abs(approach(30) - approach(144)) < 1e-9);
});

test('yazı alanındaki tuşlar oyuna gitmez', () => {
  assert.equal(isTyping({ target: { closest: () => ({}) } }), true);
  assert.equal(isTyping({ target: { closest: () => null } }), false);
  assert.equal(isTyping({ target: {} }), false);
});

test('rekor birleştirme alan başına iyi olanı seçer, bozuk değeri atlar', () => {
  assert.deepEqual(mergeBest({ bestScore: 0, bestWave: 1 }, { bestScore: 50 }, { bestScore: 20, bestWave: 4 }), { bestScore: 50, bestWave: 4 });
  assert.deepEqual(mergeBest({ bestStrokes: null }, { bestStrokes: 14 }, { bestStrokes: 11 }, ['bestStrokes']), { bestStrokes: 11 });
  assert.deepEqual(mergeBest({ bestStrokes: null }, null, undefined, ['bestStrokes']), { bestStrokes: null });
  assert.deepEqual(mergeBest({ bestScore: 0 }, { bestScore: 'bozuk' }, { bestScore: NaN }), { bestScore: 0 });
});

test('createShared aynı parçayı bir kez üretir', () => {
  const share = createShared();
  let made = 0;
  const make = () => ({ id: made += 1 });
  assert.equal(share('lazer', make), share('lazer', make));
  assert.notEqual(share('engel', make), share('lazer', make));
  assert.equal(made, 2);
});

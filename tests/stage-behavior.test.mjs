// Ortak sahnenin düğmeleri gerçekten iş görüyor mu? "Devam et" bir süre oyunu sürdürmeden kartı kapatıyordu.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { installDom, node } from './helpers/mini-dom.mjs';

installDom();
const { createStage } = await import('../game-stage.js');

let frame;
let pauseButton;
let calls;
let stage;
// Gerçek sayfalardaki gibi: duraklat düğmesi oyun çerçevesinin DIŞINDA, panelin üst çubuğundadır.
beforeEach(() => {
  const body = installDom();
  const panel = node('section', { className: 'play-panel' });
  const bar = node('div', { className: 'play-bar' });
  pauseButton = node('button', { id: 'pause-button' });
  frame = node('div', { className: 'board-frame' });
  bar.append(pauseButton);
  panel.append(bar, frame);
  body.append(panel);
  calls = [];
  pauseButton.addEventListener('click', () => calls.push('duraklat düğmesi'));
  stage = createStage({ root: frame, title: 'Deneme', rules: [{ key: 'A', desc: 'Sola git' }], onStart: () => calls.push('başlat'), onRestart: () => calls.push('yeniden') });
});
const press = label => {
  const button = stage.card.all().find(item => item.tag === 'button' && item.textContent === label);
  assert.ok(button, `"${label}" düğmesi yok`);
  button.click();
};

test('Devam et: oyunun duraklat düğmesini çalıştırır ve kartı kapatır', () => {
  stage.showPause();
  assert.equal(stage.visible, true);
  press('Devam et');
  assert.deepEqual(calls, ['duraklat düğmesi']);
  assert.equal(stage.visible, false);
});

test('mola kartındaki Yeniden başlat oyunu sürdürmez, yeni tur açar', () => {
  stage.showPause();
  press('Yeniden başlat');
  assert.deepEqual(calls, ['yeniden']);
  assert.equal(stage.visible, false);
});

test('Başla ve Tekrar oyna doğru işlevi bir kez çağırır', () => {
  stage.showStart();
  press('Başla');
  stage.showGameOver({ score: 10, bestScore: 20 });
  press('Tekrar oyna');
  assert.deepEqual(calls, ['başlat', 'yeniden']);
  assert.equal(stage.visible, false);
});

test('Tahtaya bak kartı kapatır, Sonucu göster aynı kartı geri açar', () => {
  stage.showGameOver({ score: 10 });
  press('Tahtaya bak');
  assert.equal(stage.visible, false);
  frame.querySelector('.stage-reopen').click();
  assert.equal(stage.visible, true);
  assert.deepEqual(calls, []);
});

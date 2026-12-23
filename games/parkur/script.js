import { createGame, jump, slide, steer, start, pause, step } from './logic.js?v=202612231945';
import { createParkurScene } from './scene.js?v=202612231945';
import { audio } from './audio.js?v=202612231945';
import { SCREEN_RIGHT, createFixedStep, createRecords, isTyping } from '../../game-runtime.js?v=202612231945';
import { createStage } from '../../game-stage.js?v=202612231945';

const canvas = document.getElementById('board');
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const statusEl = document.getElementById('status');
const pauseBtn = document.getElementById('pause-button');
const newBtn = document.getElementById('new-game');
const soundBtn = document.getElementById('sound-button');
const distanceEl = document.getElementById('distance-value');
const coinsEl = document.getElementById('coin-value');
const powerupEl = document.getElementById('powerup-label');

const saveStateEl = document.getElementById('save-state');
const records = createRecords({
  gameId: 'parkur',
  defaults: { bestScore: 0, bestDistance: 0 },
  onChange: best => { bestScoreEl.textContent = best.bestScore; },
  onStatus: message => { saveStateEl.textContent = message; }
});
let game = createGame();
let isSoundMuted = false;
let sceneView;

try {
  sceneView = createParkurScene(canvas);
} catch (error) {
  console.error('Parkur sahnesi başlatılamadı:', error);
  statusEl.textContent = '3D oyun bu tarayıcıda açılamadı. WebGL desteğini kontrol et.';
  canvas.setAttribute('aria-label', 'Parkur oyunu açılamadı. Tarayıcıda WebGL desteği gerekli.');
}

const stage = createStage({
  root: document.querySelector('.board-frame'),
  title: 'Çatı Hattı',
  kicker: 'İSTANBUL · PARKUR ZAMANA KARŞI',
  rules: [
    { key: 'A / D veya ← / →', desc: 'Üç rota şeridinde sağa ve sola ilerle' },
    { key: 'W / ↑ / Boşluk', desc: 'Bariyerleri ve çatı boşluklarını aş' },
    { key: 'S / ↓', desc: 'Alçak kirişlerin altından kay' },
    { key: 'Dokunmatik', desc: 'Düğmeleri kullan veya kaydır' }
  ],
  onStart: () => { game = start(game); updateButtons(); },
  onRestart: () => resetGame()
});

function resetGame() {
  ended = false;
  game = start(createGame(Date.now()));
  scoreEl.textContent = '0';
  distanceEl.textContent = '0 m';
  coinsEl.textContent = '0';
  powerupEl.textContent = '';
  updateButtons();
}

function updateButtons() {
  const running = game.status === 'running';
  pauseBtn.innerHTML = running
    ? '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" fill="currentColor"/></svg><span>Durdur</span>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>' + (game.status === 'paused' ? 'Devam' : game.status === 'over' ? 'Tekrar' : 'Başla') + '</span>';
  statusEl.textContent = running ? game.message : game.status === 'paused' ? 'Oyun duraklatıldı.' : game.status === 'over' ? 'Finiş! Yeni koşu için Tekrar’a bas.' : 'Başlamak için Başla’ya bas.';
  pauseBtn.setAttribute('aria-label', running ? 'Oyunu duraklat' : game.status === 'paused' ? 'Oyuna devam et' : game.status === 'over' ? 'Yeni koşuya başla' : 'Oyunu başlat');
}

function performAction(action) {
  if (game.status !== 'running') return;
  if (action === 'left') game = steer(game, -SCREEN_RIGHT);
  else if (action === 'right') game = steer(game, SCREEN_RIGHT);
  else if (action === 'jump' && !game.jumping) { game = jump(game); audio.playJump(); }
  else if (action === 'slide' && !game.sliding) { game = slide(game); audio.playSlide(); }
}

const keyActions = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide'
};
window.addEventListener('keydown', event => {
  if (isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === 'KeyP' || (event.code === 'Escape' && game.status !== 'over')) { event.preventDefault(); if (!event.repeat) togglePause(); return; }
  // Kart açıkken Boşluk ve oklar karttaki düğmelere aittir.
  if (stage.visible) return;
  const action = keyActions[event.code];
  if (action) { event.preventDefault(); if (!event.repeat || action === 'left' || action === 'right') performAction(action); }
});

document.querySelectorAll('.steer-pad button').forEach(button => {
  button.addEventListener('pointerdown', event => { event.preventDefault(); performAction(button.dataset.action); });
});

let swipeStart = null;
canvas.addEventListener('pointerdown', event => {
  if (event.pointerType === 'mouse' || game.status !== 'running') return;
  swipeStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
  try { canvas.setPointerCapture(event.pointerId); } catch {}
});
canvas.addEventListener('pointerup', event => {
  if (!swipeStart || swipeStart.id !== event.pointerId) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
  if (Math.abs(dx) > Math.abs(dy)) performAction(dx < 0 ? 'left' : 'right');
  else performAction(dy < 0 ? 'jump' : 'slide');
});

canvas.addEventListener('pointercancel', () => { swipeStart = null; });

function togglePause() {
  if (game.status === 'running') {
    game = pause(game); updateButtons(); stage.showPause?.();
  } else if (game.status === 'paused') {
    game = pause(game); updateButtons(); stage.close?.();
  } else if (game.status === 'ready') {
    game = start(game); updateButtons(); stage.close?.();
  } else if (game.status === 'over') {
    resetGame(); stage.close?.();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.status === 'running') { game = pause(game); updateButtons(); stage.showPause?.({ focus: false }); }
});
pauseBtn.addEventListener('click', togglePause);
newBtn.addEventListener('click', () => { resetGame(); stage.close?.(); });
soundBtn.addEventListener('click', () => {
  isSoundMuted = audio.toggleMute();
  soundBtn.querySelector('.sound-icon-on')?.classList.toggle('hidden', isSoundMuted);
  soundBtn.querySelector('.sound-icon-off')?.classList.toggle('hidden', !isSoundMuted);
  soundBtn.setAttribute('aria-pressed', String(isSoundMuted));
  soundBtn.setAttribute('aria-label', isSoundMuted ? 'Sesi aç' : 'Sesi kapat');
});

function resizeScene() { sceneView?.resize(); }
window.addEventListener('resize', resizeScene);
window.addEventListener('game:fullscreenfit', resizeScene);

let lastTime = performance.now();
const physics = createFixedStep();
let ended = false;
let sceneTime = 0;
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  if (game.status === 'running') {
    sceneTime += dt;
    const previousCoins = game.coins;
    physics.advance(dt, seconds => { game = step(game, seconds); });
    if (game.coins > previousCoins) audio.playCoin();
    audio.updateRunning(dt, !game.jumping && game.sliding <= 0);
    scoreEl.textContent = game.score;
    distanceEl.textContent = `${Math.floor(game.distance)} m`;
    coinsEl.textContent = game.coins;
    powerupEl.textContent = game.messageTime > 0 ? game.message : `${game.crashes} düşüş`;
    if (game.status === 'over' && !ended) {
      ended = true;
      audio.playCrash();
      records.submit({ bestScore: game.score, bestDistance: Math.floor(game.distance) });
      updateButtons();
      stage.showGameOver?.({
        score: game.score, bestScore: records.value.bestScore,
        details: [{ label: 'Mesafe', value: `${Math.floor(game.distance)} m` }, { label: 'Altın', value: game.coins }]
      });
    }
  } else if (game.status === 'ready') ended = false;
  sceneView.update(game, dt, sceneTime);
  sceneView.render();
}


if (sceneView) {
  updateButtons();
  requestAnimationFrame(animate);
  stage.showStart();
}

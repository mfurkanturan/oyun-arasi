import { createGame, nextLevel, steerPaddle, launchBall, step, pause, TUNNEL, PADDLE_Z, BALL_RADIUS } from './logic.js?v=202612232011';
import { audio } from './audio.js?v=202612232011';
import { SCREEN_RIGHT, createFixedStep, createRecords, createShared, isTyping } from '../../game-runtime.js?v=202612232011';
import { createStage } from '../../game-stage.js?v=202612232011';

const canvas = document.getElementById('board');
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const statusEl = document.getElementById('status');
const pauseBtn = document.getElementById('pause-button');
const newBtn = document.getElementById('new-game');
const soundBtn = document.getElementById('sound-button');
const levelBadgeEl = document.getElementById('level-badge');
const lifeHearts = document.querySelectorAll('.life-heart');
const launchBtn = document.getElementById('launch-btn');

const saveStateEl = document.getElementById('save-state');
const records = createRecords({
  gameId: 'blok-kirici',
  defaults: { bestScore: 0 },
  onChange: best => { bestScoreEl.textContent = best.bestScore; },
  onStatus: message => { saveStateEl.textContent = message; }
});

let game = createGame();
let isSoundMuted = false;
const share = createShared();

// ---- THREE.JS 3D SAHNE KURULUMU -----------------------------------------------------------------
const THREE = window.THREE;
let renderer, scene, camera;
let paddleMesh;
let ballMeshes = new Map();
let blockMeshes = new Map();
let powerupMeshes = new Map();

function init3D() {
  if (!THREE) return;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080816);

  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 480;
  const height = rect.height || 640;

  camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 150);
  camera.position.set(0, 0, -4.5);
  camera.lookAt(0, 0, 20);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);

  // Işıklandırma
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xa55eea, 1.0);
  dirLight.position.set(0, 10, -5);
  scene.add(dirLight);

  // 1. Tünel Tel Kafes (Neon Grid Tunnel)
  const tunnelGeo = new THREE.BoxGeometry(
    TUNNEL.maxX - TUNNEL.minX,
    TUNNEL.maxY - TUNNEL.minY,
    TUNNEL.maxZ - TUNNEL.minZ
  );
  const edges = new THREE.EdgesGeometry(tunnelGeo);
  const tunnelMat = new THREE.LineBasicMaterial({ color: 0x3b2d60, transparent: true, opacity: 0.6 });
  const tunnelWire = new THREE.LineSegments(edges, tunnelMat);
  tunnelWire.position.set(0, 0, (TUNNEL.minZ + TUNNEL.maxZ) / 2);
  scene.add(tunnelWire);

  // 2. 3D Neon Raket
  const paddleGeo = new THREE.BoxGeometry(game.paddle.w, game.paddle.h, game.paddle.d);
  const paddleMat = new THREE.MeshStandardMaterial({
    color: 0x8854d0,
    emissive: 0x8854d0,
    emissiveIntensity: 0.5,
    roughness: 0.2
  });
  paddleMesh = new THREE.Mesh(paddleGeo, paddleMat);
  paddleMesh.position.set(game.paddle.x, game.paddle.y, PADDLE_Z);
  scene.add(paddleMesh);

  buildBlocks3D();
}

function buildBlocks3D() {
  cleanupBlocks();
  for (const block of game.blocks) {
    const geo = share('block', () => new THREE.BoxGeometry(block.w, block.h, block.d));
    const mat = share(`block-${block.color}`, () => new THREE.MeshStandardMaterial({
      color: block.color,
      emissive: block.color,
      emissiveIntensity: 0.35,
      roughness: 0.3
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(block.x, block.y, block.z);
    scene.add(mesh);
    blockMeshes.set(block.id, mesh);
  }
}

function cleanupBlocks() {
  for (const [, mesh] of blockMeshes) scene.remove(mesh);
  blockMeshes.clear();
}

// 3D Top Mesh
function getOrCreateBallMesh(ball) {
  if (ballMeshes.has(ball.id)) {
    return ballMeshes.get(ball.id);
  }
  const geo = share('ball', () => new THREE.SphereGeometry(BALL_RADIUS, 16, 16));
  const mat = share('ball-mat', () => new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x00d2d3,
    emissiveIntensity: 0.8,
    roughness: 0.1
  }));
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  ballMeshes.set(ball.id, mesh);
  return mesh;
}

// 3D Güçlendirme Mesh
function getOrCreatePowerupMesh(pw) {
  if (powerupMeshes.has(pw.id)) {
    return powerupMeshes.get(pw.id);
  }
  const geo = share('powerup', () => new THREE.CylinderGeometry(0.2, 0.2, 0.4, 8).rotateZ(Math.PI / 2));
  const mat = share(`powerup-${pw.type}`, () => new THREE.MeshStandardMaterial({
    color: pw.type === 'multiball' ? 0x2ed573 : 0xffa502,
    emissive: pw.type === 'multiball' ? 0x2ed573 : 0xffa502,
    emissiveIntensity: 0.5
  }));
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  powerupMeshes.set(pw.id, mesh);
  return mesh;
}

// Sahne / Modal
const stage = createStage({
  root: document.querySelector('.board-frame'),
  title: '3D Blok Kırıcı',
  kicker: 'OYUN ARASI 3D',
  rules: [
    { key: 'Fare / Parmağını Gezdir', desc: 'Raketi tünelde hareket ettir' },
    { key: 'Tıkla veya Boşluk', desc: 'Topu fırlat ve oyunu başlat' },
    { key: 'Blokları Temizle', desc: 'Düşen çoklu top ve geniş raket güçlendirmelerini yakala' }
  ],
  onStart: () => {
    launch();
    updateHUD();
  },
  onRestart: () => {
    game = createGame();
    buildBlocks3D();
    launch();
    updateHUD();
  }
});

function launch() {
  game = launchBall(game);
  if (launchBtn) launchBtn.style.display = 'none';
  statusEl.textContent = 'Topu kaçırma!';
}

function updateHUD() {
  scoreEl.textContent = game.score;
  if (levelBadgeEl) levelBadgeEl.textContent = `BÖLÜM ${game.level}`;

  lifeHearts.forEach((heart, idx) => {
    heart.classList.toggle('lost', idx >= game.lives);
  });

  const hasAttached = game.balls.some(b => b.isAttached);
  if (launchBtn) {
    launchBtn.style.display = hasAttached ? 'block' : 'none';
  }
}

// Girdiler & Raket Kontrolü
function handlePointerMove(e) {
  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1 to 1
  const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1); // -1 to 1

  const targetX = nx * SCREEN_RIGHT * (TUNNEL.maxX - 1.0);
  const targetY = ny * 2.0 - 0.5;
  game = steerPaddle(game, targetX, targetY);
}

canvas.addEventListener('pointermove', handlePointerMove);
canvas.addEventListener('pointerdown', e => {
  handlePointerMove(e);
  if (game.balls.some(b => b.isAttached)) {
    launch();
  }
});

if (launchBtn) {
  launchBtn.addEventListener('pointerdown', e => {
    e.preventDefault();
    launch();
  });
}

const keys = {};
const releaseKeys = () => Object.keys(keys).forEach(code => { keys[code] = false; });
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', releaseKeys);

window.addEventListener('keydown', e => {
  if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP') {
    if (!e.repeat) togglePause();
    return;
  }
  // Kart açıkken Boşluk ve oklar karttaki düğmelere aittir; odak düğmede değilse Boşluk oyunu başlatır.
  if (stage.visible) {
    if (e.code !== 'Space' || game.status !== 'ready' || e.target.closest?.('button, a, summary')) return;
    e.preventDefault();
    stage.start?.();
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) {
    e.preventDefault();
  }
  if (e.code === 'Space') {
    if (game.balls.some(b => b.isAttached)) {
      launch();
    }
  }
  keys[e.code] = true;
});

// Basılı tutulan yön tuşları raketi sabit hızla kaydırır (birim/saniye).
const PADDLE_KEY_SPEED = 9;
function movePaddleWithKeys(seconds) {
  const right = Number(Boolean(keys.ArrowRight || keys.KeyD)) - Number(Boolean(keys.ArrowLeft || keys.KeyA));
  const up = Number(Boolean(keys.ArrowUp || keys.KeyW)) - Number(Boolean(keys.ArrowDown || keys.KeyS));
  if (!right && !up) return;
  const distance = PADDLE_KEY_SPEED * seconds;
  game = steerPaddle(game, game.paddle.x + right * SCREEN_RIGHT * distance, game.paddle.y + up * distance);
}

function togglePause() {
  if (game.status === 'running') {
    game = pause(game);
    stage.showPause?.();
  } else if (game.status === 'paused') {
    game = pause(game);
    stage.close?.();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.status === 'running') {
    releaseKeys();
    game = pause(game);
    updateHUD();
    stage.showPause?.({ focus: false });
  }
});

pauseBtn.addEventListener('click', togglePause);
newBtn.addEventListener('click', () => {
  game = createGame();
  buildBlocks3D();
  updateHUD();
  stage.close?.();
});

soundBtn.addEventListener('click', () => {
  isSoundMuted = audio.toggleMute();
  const onIcon = soundBtn.querySelector('.sound-icon-on');
  const offIcon = soundBtn.querySelector('.sound-icon-off');
  if (onIcon && offIcon) {
    onIcon.classList.toggle('hidden', isSoundMuted);
    offIcon.classList.toggle('hidden', !isSoundMuted);
  }
});

// Boyutlandırma
function onResize() {
  if (!renderer || !camera) return;
  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 480;
  const height = rect.height || 640;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}
window.addEventListener('resize', onResize);
window.addEventListener('game:fullscreenfit', onResize);

// ---- OYUN DÖNGÜSÜ (RENDER & UPDATE) --------------------------------------------------------------
let lastTime = performance.now();
const physics = createFixedStep();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  if (game.status === 'running') {
    const prevBlocks = game.blocks.length;
    const prevLives = game.lives;

    physics.advance(dt, seconds => {
      movePaddleWithKeys(seconds);
      game = step(game, seconds);
    });

    if (game.blocks.length < prevBlocks) {
      audio.playBlockHit();
    }
    if (game.lives < prevLives) {
      audio.playBallLost();
    }

    updateHUD();

    if (game.status === 'over') {
      audio.playBallLost();
      records.submit({ bestScore: game.score });
      stage.showGameOver?.({
        score: game.score,
        bestScore: records.value.bestScore,
        details: [
          { label: 'Bölüm', value: game.level },
          { label: 'Kırılan Blok', value: game.level * 24 - game.blocks.length }
        ]
      });
    } else if (game.status === 'won') {
      audio.playPowerup();
      // Sonraki seviyeye geç
      game = nextLevel(game);
      buildBlocks3D();
      updateHUD();
    }
  }

  // Top fırlatılmadan önce de raket klavyeyle ayarlanır.
  if (game.status === 'ready' && !stage.visible) movePaddleWithKeys(dt);

  // 1. Raket Konumu ve Genişliği
  if (paddleMesh) {
    paddleMesh.position.set(game.paddle.x, game.paddle.y, PADDLE_Z);
    paddleMesh.scale.x = game.paddle.w / 2.2;
  }

  // 2. Topları Çiz
  const activeBallIds = new Set(game.balls.map(b => b.id));
  for (const [id, mesh] of ballMeshes) {
    if (!activeBallIds.has(id)) {
      scene.remove(mesh);
      ballMeshes.delete(id);
    }
  }
  for (const ball of game.balls) {
    const mesh = getOrCreateBallMesh(ball);
    mesh.position.set(ball.x, ball.y, ball.z);
  }

  // 3. Kırılan Blokları Sahneden Kaldır
  const activeBlockIds = new Set(game.blocks.map(b => b.id));
  for (const [id, mesh] of blockMeshes) {
    if (!activeBlockIds.has(id)) {
      scene.remove(mesh);
      blockMeshes.delete(id);
    }
  }

  // 4. Düşen Güçlendirmeleri Çiz ve Döndür
  const activePwIds = new Set(game.powerups.map(p => p.id));
  for (const [id, mesh] of powerupMeshes) {
    if (!activePwIds.has(id)) {
      scene.remove(mesh);
      powerupMeshes.delete(id);
    }
  }
  for (const pw of game.powerups) {
    const mesh = getOrCreatePowerupMesh(pw);
    mesh.position.set(pw.x, pw.y, pw.z);
    if (game.status === 'running') mesh.rotation.y += dt * 3;
  }

  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}


try { init3D(); } catch (error) { renderer = null; console.error('3D sahne açılamadı:', error); }
updateHUD();
if (renderer) {
  requestAnimationFrame(animate);
  stage.showStart();
} else {
  statusEl.textContent = '3D sahne açılamadı. Bağlantını ve tarayıcının WebGL desteğini kontrol edip sayfayı yenile.';
}

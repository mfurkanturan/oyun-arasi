import { createGame, steer, shoot, start, pause, step, SHIP_BOUNDS } from './logic.js?v=202612232011';
import { audio } from './audio.js?v=202612232011';
import { SCREEN_RIGHT, createFixedStep, createRecords, createShared, isTyping, prefersReducedMotion } from '../../game-runtime.js?v=202612232011';
import { createStage } from '../../game-stage.js?v=202612232011';

const canvas = document.getElementById('board');
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const statusEl = document.getElementById('status');
const pauseBtn = document.getElementById('pause-button');
const newBtn = document.getElementById('new-game');
const soundBtn = document.getElementById('sound-button');
const waveBadgeEl = document.getElementById('wave-badge');
const shieldPips = document.querySelectorAll('.shield-pip');

const saveStateEl = document.getElementById('save-state');
const records = createRecords({
  gameId: 'uzay',
  defaults: { bestScore: 0, bestWave: 1 },
  onChange: best => { bestScoreEl.textContent = best.bestScore; },
  onStatus: message => { saveStateEl.textContent = message; }
});

let game = createGame();
let isSoundMuted = false;
let isPointerDown = false;
let isFireHeld = false;
const share = createShared();

// ---- THREE.JS 3D SAHNE KURULUMU -----------------------------------------------------------------
const THREE = window.THREE;
let renderer, scene, camera;
let shipGroup, shipMesh, cockpitMesh, leftThruster, rightThruster;
let starfield, starGeo;
let laserMeshes = new Map();
let enemyMeshes = new Map();
let explosionParticles = [];

function init3D() {
  if (!THREE) return;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x04060e);

  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 480;
  const height = rect.height || 640;

  camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 200);
  camera.position.set(0, 1.8, -7.5);
  camera.lookAt(0, 0.6, 25);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);

  // Işıklandırma
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0x70a1ff, 1.2);
  dirLight.position.set(5, 15, -10);
  scene.add(dirLight);

  const backLight = new THREE.DirectionalLight(0xff4757, 0.6);
  backLight.position.set(-8, -5, 30);
  scene.add(backLight);

  // 1. Yıldız Tarlası (Starfield)
  const starCount = 450;
  starGeo = new THREE.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 60;
    starPositions[i * 3 + 1] = (Math.random() - 0.5) * 45;
    starPositions[i * 3 + 2] = Math.random() * 160 - 20;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.85 });
  starfield = new THREE.Points(starGeo, starMat);
  scene.add(starfield);

  // 2. Oyuncunun 3D Uzay Avcısı Gemisi
  shipGroup = new THREE.Group();

  // Gövde (Aerodinamik delta gövde)
  const bodyGeo = new THREE.ConeGeometry(0.7, 3.2, 5);
  bodyGeo.rotateX(Math.PI / 2);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2ed573, roughness: 0.3, metalness: 0.5 });
  shipMesh = new THREE.Mesh(bodyGeo, bodyMat);
  shipGroup.add(shipMesh);

  // Kokpit Camı
  const cockpitGeo = new THREE.BoxGeometry(0.35, 0.3, 1.2);
  const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x00d2d3, emissive: 0x00d2d3, emissiveIntensity: 0.5, roughness: 0.1 });
  cockpitMesh = new THREE.Mesh(cockpitGeo, cockpitMat);
  cockpitMesh.position.set(0, 0.28, 0.2);
  shipGroup.add(cockpitMesh);

  // Kanatlar
  const wingGeo = new THREE.BoxGeometry(3.6, 0.08, 1.1);
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x1e272e, roughness: 0.4 });
  const wing = new THREE.Mesh(wingGeo, wingMat);
  wing.position.set(0, 0, -0.4);
  shipGroup.add(wing);

  // Çift Plazma Namluları
  [-0.9, 0.9].forEach(px => {
    const cannonGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.9, 8);
    cannonGeo.rotateX(Math.PI / 2);
    const cannonMat = new THREE.MeshStandardMaterial({ color: 0xff4757, metalness: 0.8 });
    const cannon = new THREE.Mesh(cannonGeo, cannonMat);
    cannon.position.set(px, 0, 0.2);
    shipGroup.add(cannon);
  });

  // İyon Motor Egzoz Parlamaları
  const thrusterGeo = new THREE.CylinderGeometry(0.12, 0.04, 0.5, 8);
  thrusterGeo.rotateX(Math.PI / 2);
  const thrusterMat = new THREE.MeshBasicMaterial({ color: 0x00d2d3 });

  leftThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  leftThruster.position.set(-0.35, 0, -1.7);
  shipGroup.add(leftThruster);

  rightThruster = new THREE.Mesh(thrusterGeo, thrusterMat);
  rightThruster.position.set(0.35, 0, -1.7);
  shipGroup.add(rightThruster);

  scene.add(shipGroup);
}

// 3D Lazer Mesh
function getOrCreateLaserMesh(laser) {
  if (laserMeshes.has(laser.id)) {
    return laserMeshes.get(laser.id);
  }
  const geo = share('laser', () => new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8).rotateX(Math.PI / 2));
  const mat = share('laser-mat', () => new THREE.MeshBasicMaterial({ color: 0x2ed573 }));
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  laserMeshes.set(laser.id, mesh);
  return mesh;
}

// 3D Düşman Mesh
function getOrCreateEnemyMesh(enemy) {
  if (enemyMeshes.has(enemy.id)) {
    return enemyMeshes.get(enemy.id);
  }

  let mesh;
  if (enemy.type === 'asteroid') {
    const geo = share('asteroid', () => new THREE.DodecahedronGeometry(enemy.radius, 1));
    const mat = share('asteroid-mat', () => new THREE.MeshStandardMaterial({ color: 0x747d8c, roughness: 0.9, flatShading: true }));
    mesh = new THREE.Mesh(geo, mat);
  } else if (enemy.type === 'cruiser') {
    const geo = share('cruiser', () => new THREE.BoxGeometry(enemy.radius * 1.5, enemy.radius * 0.8, enemy.radius * 2.2));
    const mat = share('cruiser-mat', () => new THREE.MeshStandardMaterial({ color: 0x57606f, metalness: 0.6, roughness: 0.3 }));
    mesh = new THREE.Mesh(geo, mat);
  } else {
    // Drone
    const group = new THREE.Group();
    const coreGeo = share('drone', () => new THREE.OctahedronGeometry(enemy.radius));
    const coreMat = share('drone-mat', () => new THREE.MeshStandardMaterial({ color: 0xff4757, roughness: 0.3 }));
    const core = new THREE.Mesh(coreGeo, coreMat);
    group.add(core);

    const eyeGeo = share('eye', () => new THREE.SphereGeometry(enemy.radius * 0.35, 8, 8));
    const eyeMat = share('eye-mat', () => new THREE.MeshBasicMaterial({ color: 0xff6b81 }));
    const eye = new THREE.Mesh(eyeGeo, eyeMat);
    eye.position.z = -enemy.radius * 0.7;
    group.add(eye);
    mesh = group;
  }

  scene.add(mesh);
  enemyMeshes.set(enemy.id, mesh);
  return mesh;
}

// Sahne / Modal
const stage = createStage({
  root: document.querySelector('.board-frame'),
  title: '3D Uzay Avcısı',
  kicker: 'OYUN ARASI 3D',
  rules: [
    { key: 'Fare / Parmağını Sürükle', desc: 'Gemiyi yönlendir ve nişan al' },
    { key: 'Boşluk veya Ekrana Bas', desc: 'Çift plazma lazeri ateşle' },
    { key: '3 Kalkan Canı', desc: 'Asteroit ve düşman dronlarını imha et' }
  ],
  onStart: () => {
    game = start(game);
    updateButtons();
  },
  onRestart: () => {
    cleanupMeshes();
    game = start(createGame(Date.now()));
    updateButtons();
    updateShieldHUD();
  }
});

function cleanupMeshes() {
  for (const [, mesh] of laserMeshes) scene.remove(mesh);
  laserMeshes.clear();
  for (const [, mesh] of enemyMeshes) scene.remove(mesh);
  enemyMeshes.clear();
}

function updateButtons() {
  if (game.status === 'running') {
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" fill="currentColor"/></svg><span>Durdur</span>';
    statusEl.textContent = 'Hedefleri yok et!';
  } else if (game.status === 'paused') {
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Devam</span>';
    statusEl.textContent = 'Oyun duraklatıldı.';
  } else {
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Başla</span>';
    statusEl.textContent = 'Başlamak için Başla\'ya bas.';
  }
}

function updateShieldHUD() {
  shieldPips.forEach((pip, index) => {
    pip.classList.toggle('lost', index >= game.ship.shields);
  });
  if (waveBadgeEl) {
    waveBadgeEl.textContent = `DALGA ${game.wave}`;
  }
}

// Kontroller & Girdiler
const keys = {};
window.addEventListener('keydown', e => {
  if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP') {
    if (!e.repeat) togglePause();
    return;
  }
  // Kart açıkken Boşluk ve oklar karttaki düğmelere aittir.
  if (stage.visible) return;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyS', 'KeyA', 'KeyD'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;
});

window.addEventListener('keyup', e => {
  keys[e.code] = false;
});

function releaseInputs() {
  Object.keys(keys).forEach(code => { keys[code] = false; });
  isPointerDown = false;
  isFireHeld = false;
}
window.addEventListener('blur', releaseInputs);

// Fare ve Dokunmatik Takibi (Crosshair & Aim)
function handlePointerMove(e) {
  if (game.status !== 'running') return;
  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1 to 1
  const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1); // -1 to 1
  game.ship.targetX = nx * SCREEN_RIGHT * SHIP_BOUNDS.maxX * 0.95;
  game.ship.targetY = ny * SHIP_BOUNDS.maxY * 0.95;
}

canvas.addEventListener('pointermove', handlePointerMove);
canvas.addEventListener('pointerdown', e => {
  isPointerDown = true;
  handlePointerMove(e);
  if (game.status === 'running') {
    const prevLasers = game.lasers.length;
    game = shoot(game);
    if (game.lasers.length > prevLasers) {
      audio.playLaser();
    }
  }
});
canvas.addEventListener('pointerup', () => { isPointerDown = false; });
window.addEventListener('pointerup', e => { if (e.pointerType === 'mouse') isPointerDown = false; });
canvas.addEventListener('pointercancel', () => { isPointerDown = false; });

const touchFireBtn = document.getElementById('fire-button');
if (touchFireBtn) {
  touchFireBtn.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (game.status === 'running') {
      isFireHeld = true;
      const prevLasers = game.lasers.length;
      game = shoot(game);
      if (game.lasers.length > prevLasers) {
        audio.playLaser();
      }
    }
  });
  // Basılı tutunca ateş sürer; nişan parmağının kalkması ateşi, ateş parmağının kalkması nişanı bozmaz.
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) touchFireBtn.addEventListener(type, () => { isFireHeld = false; });
  touchFireBtn.addEventListener('contextmenu', e => e.preventDefault());
}

function togglePause() {
  if (game.status === 'running') {
    game = pause(game);
    updateButtons();
    stage.showPause?.();
  } else if (game.status === 'paused') {
    game = pause(game);
    updateButtons();
    stage.close?.();
  } else if (game.status === 'ready') {
    game = start(game);
    updateButtons();
    stage.close?.();
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.status === 'running') {
    releaseInputs();
    game = pause(game);
    updateButtons();
    stage.showPause?.({ focus: false });
  }
});

pauseBtn.addEventListener('click', togglePause);
newBtn.addEventListener('click', () => {
  cleanupMeshes();
  game = start(createGame(Date.now()));
  updateButtons();
  updateShieldHUD();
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
    let dx = 0, dy = 0;
    if (keys['ArrowLeft'] || keys['KeyA']) dx -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) dx += 1;
    if (keys['ArrowUp'] || keys['KeyW']) dy += 1;
    if (keys['ArrowDown'] || keys['KeyS']) dy -= 1;

    const prevShields = game.ship.shields;
    const prevWave = game.wave;
    const prevKills = game.kills;

    const fire = keys['Space'] || isPointerDown || isFireHeld;
    let fired = false;
    physics.advance(dt, seconds => {
      const cooldown = game.fireCooldown;
      game = step(game, seconds, { dx: dx * SCREEN_RIGHT, dy, fire });
      if (game.fireCooldown > cooldown) fired = true;
    });

    if (fired) {
      audio.playLaser();
    }
    if (game.kills > prevKills) {
      audio.playExplosion();
    }
    if (game.ship.shields < prevShields) {
      audio.playShieldHit();
      updateShieldHUD();
    }
    if (game.wave > prevWave) {
      audio.playWaveAdvance();
      updateShieldHUD();
    }

    scoreEl.textContent = game.score;

    if (game.status === 'over') {
      audio.playExplosion();
      records.submit({ bestScore: game.score, bestWave: game.wave });
      updateButtons();
      updateShieldHUD();
      stage.showGameOver?.({
        score: game.score,
        bestScore: records.value.bestScore,
        details: [
          { label: 'Dalga', value: game.wave },
          { label: 'İmha Edilen', value: game.kills }
        ]
      });
    }
  }

  // 1. Yıldızları ilerlet (Warp Speed)
  if (starGeo && game.status === 'running' && !prefersReducedMotion()) {
    const positions = starGeo.attributes.position.array;
    for (let i = 2; i < positions.length; i += 3) {
      positions[i] -= (35 + (game.status === 'running' ? game.wave * 4 : 0)) * dt;
      if (positions[i] < -15) {
        positions[i] += 160;
      }
    }
    starGeo.attributes.position.needsUpdate = true;
  }

  // 2. Gemi 3D Konumu ve Yana Yatışı
  if (shipGroup) {
    shipGroup.position.x = game.ship.x;
    shipGroup.position.y = game.ship.y;
    shipGroup.rotation.z = game.ship.roll;
    shipGroup.rotation.x = -game.ship.y * 0.05;

    // Hasar anında yanıp sönme (invulnerability)
    if (game.status === 'running') {
      const isFlashing = !prefersReducedMotion() && game.ship.invulnerableTimer > 0 && Math.sin(now * 0.03) > 0;
      shipGroup.visible = !isFlashing;

      // İyon alevi nabzı
      const flameScale = 1 + Math.sin(now * 0.02) * 0.3;
      leftThruster.scale.set(1, 1, flameScale);
      rightThruster.scale.set(1, 1, flameScale);
    }
  }

  // 3. Lazerleri 3D olarak çiz
  const activeLaserIds = new Set(game.lasers.map(l => l.id));
  for (const [id, mesh] of laserMeshes) {
    if (!activeLaserIds.has(id)) {
      scene.remove(mesh);
      laserMeshes.delete(id);
    }
  }
  for (const laser of game.lasers) {
    const mesh = getOrCreateLaserMesh(laser);
    mesh.position.set(laser.x, laser.y, laser.z);
  }

  // 4. Düşmanları 3D olarak çiz
  const activeEnemyIds = new Set(game.enemies.map(e => e.id));
  for (const [id, mesh] of enemyMeshes) {
    if (!activeEnemyIds.has(id)) {
      scene.remove(mesh);
      enemyMeshes.delete(id);
    }
  }
  for (const enemy of game.enemies) {
    const mesh = getOrCreateEnemyMesh(enemy);
    mesh.position.set(enemy.x, enemy.y, enemy.z);
    mesh.rotation.x = enemy.rotX;
    mesh.rotation.y = enemy.rotY;
  }

  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}


try { init3D(); } catch (error) { renderer = null; console.error('3D sahne açılamadı:', error); }
updateShieldHUD();
if (renderer) {
  requestAnimationFrame(animate);
  stage.showStart();
} else {
  statusEl.textContent = '3D sahne açılamadı. Bağlantını ve tarayıcının WebGL desteğini kontrol edip sayfayı yenile.';
}

import { createGame, steer, start, pause, step, BALL_RADIUS } from './logic.js?v=202612231945';
import { audio } from './audio.js?v=202612231945';
import { SCREEN_RIGHT, createFixedStep, createRecords, createShared, isTyping, smoothing } from '../../game-runtime.js?v=202612231945';
import { createStage } from '../../game-stage.js?v=202612231945';

const canvas = document.getElementById('board');
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const statusEl = document.getElementById('status');
const pauseBtn = document.getElementById('pause-button');
const newBtn = document.getElementById('new-game');
const soundBtn = document.getElementById('sound-button');

const saveStateEl = document.getElementById('save-state');
const records = createRecords({
  gameId: 'denge-topu',
  defaults: { bestScore: 0, bestDistance: 0 },
  onChange: best => { bestScoreEl.textContent = best.bestScore; },
  onStatus: message => { saveStateEl.textContent = message; }
});

let game = createGame();
let isSoundMuted = false;
let padSteer = 0;
const share = createShared();

// ---- THREE.JS 3D SAHNE KURULUMU -----------------------------------------------------------------
const THREE = window.THREE;
let renderer, scene, camera;
let ballMesh, ballGroup;
let trackMeshes = new Map();
let obstacleMeshes = new Map();
let gemMeshes = new Map();

function init3D() {
  if (!THREE) return;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060814);
  scene.fog = new THREE.FogExp2(0x060814, 0.012);

  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 480;
  const height = rect.height || 640;

  camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 180);
  camera.position.set(0, 3.2, -6.5);
  camera.lookAt(0, 1.0, 15);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);

  // Işıklandırma
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0x20bf6b, 1.2);
  dirLight.position.set(10, 20, -10);
  scene.add(dirLight);

  const hemiLight = new THREE.HemisphereLight(0x0abde3, 0x060814, 0.5);
  scene.add(hemiLight);

  // 3D Yuvarlanan Top (Denge Topu)
  ballGroup = new THREE.Group();

  const ballGeo = new THREE.IcosahedronGeometry(BALL_RADIUS, 2);
  const ballMat = new THREE.MeshStandardMaterial({
    color: 0x20bf6b,
    roughness: 0.2,
    metalness: 0.7,
    flatShading: true,
    emissive: 0x20bf6b,
    emissiveIntensity: 0.25
  });
  ballMesh = new THREE.Mesh(ballGeo, ballMat);
  ballGroup.add(ballMesh);

  // Çevresine şık neon halka
  const ringGeo = new THREE.TorusGeometry(BALL_RADIUS * 1.08, 0.03, 8, 24);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x00d2d3 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 2;
  ballGroup.add(ring);

  scene.add(ballGroup);
}

// 3D Platform Mesh Üretici
function getOrCreateTrackMesh(track) {
  if (trackMeshes.has(track.id)) {
    return trackMeshes.get(track.id);
  }

  const group = new THREE.Group();

  // Ana platform zemini
  const geo = share('box', () => new THREE.BoxGeometry(1, 1, 1));
  const mat = share('track-mat', () => new THREE.MeshStandardMaterial({ color: 0x111628, roughness: 0.4, metalness: 0.3 }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.scale.set(track.width, 0.4, track.length);
  mesh.position.y = -0.2;
  group.add(mesh);

  // Neon kenar çizgileri
  const halfW = track.width / 2;
  [-halfW, halfW].forEach(kx => {
    const borderMat = share('border-mat', () => new THREE.MeshBasicMaterial({ color: 0x20bf6b }));
    const border = new THREE.Mesh(geo, borderMat);
    border.scale.set(0.12, 0.1, track.length);
    border.position.set(kx, 0.05, 0);
    group.add(border);
  });

  group.position.set(track.x, track.y, track.z + track.length / 2);
  scene.add(group);
  trackMeshes.set(track.id, group);
  return group;
}

// 3D Engel Mesh Üretici
function getOrCreateObstacleMesh(obs) {
  if (obstacleMeshes.has(obs.id)) {
    return obstacleMeshes.get(obs.id);
  }
  const geo = share('obstacle', () => new THREE.ConeGeometry(obs.radius, 1.1, 4));
  const mat = share('obstacle-mat', () => new THREE.MeshStandardMaterial({
    color: 0xff3838,
    roughness: 0.2,
    emissive: 0xff3838,
    emissiveIntensity: 0.4,
    flatShading: true
  }));
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.55;
  scene.add(mesh);
  obstacleMeshes.set(obs.id, mesh);
  return mesh;
}

// 3D Elmas Mesh Üretici
function getOrCreateGemMesh(gem) {
  if (gemMeshes.has(gem.id)) {
    return gemMeshes.get(gem.id);
  }
  const geo = share('gem', () => new THREE.OctahedronGeometry(0.35));
  const mat = share('gem-mat', () => new THREE.MeshStandardMaterial({
    color: 0x00d2d3,
    emissive: 0x00d2d3,
    emissiveIntensity: 0.6,
    roughness: 0.1
  }));
  const mesh = new THREE.Mesh(geo, mat);
  scene.add(mesh);
  gemMeshes.set(gem.id, mesh);
  return mesh;
}

// Sahne / Modal
const stage = createStage({
  root: document.querySelector('.board-frame'),
  title: '3D Denge Topu',
  kicker: 'OYUN ARASI 3D',
  rules: [
    { key: 'A / D veya ← / →', desc: 'Topu sağa / sola yönlendir' },
    { key: 'Boşluktan Düşme', desc: 'Neon platformun üzerinde dengede kal' },
    { key: 'Kırmızı Engellerden Kaç', desc: 'Mavi elmasları toplayarak rekor kır' }
  ],
  onStart: () => {
    game = start(game);
    updateButtons();
  },
  onRestart: () => {
    cleanupMeshes();
    game = start(createGame(Date.now()));
    updateButtons();
  }
});

function cleanupMeshes() {
  for (const [, mesh] of trackMeshes) scene.remove(mesh);
  trackMeshes.clear();
  for (const [, mesh] of obstacleMeshes) scene.remove(mesh);
  obstacleMeshes.clear();
  for (const [, mesh] of gemMeshes) scene.remove(mesh);
  gemMeshes.clear();
}

function updateButtons() {
  // Yuvarlanma uğultusu süreklidir; oyun durunca ya da bitince (gizli sekmede çizim de durur) burada susar.
  if (game.status !== 'running') { padSteer = 0; audio.updateRolling(0, false); }
  if (game.status === 'running') {
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" fill="currentColor"/></svg><span>Durdur</span>';
    statusEl.textContent = 'Dengede kal!';
  } else if (game.status === 'paused') {
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Devam</span>';
    statusEl.textContent = 'Oyun duraklatıldı.';
  } else {
    pauseBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Başla</span>';
    statusEl.textContent = 'Başlamak için Başla\'ya bas.';
  }
}

// Kontroller
const keys = {};
window.addEventListener('keydown', e => {
  if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'KeyP') {
    if (!e.repeat) togglePause();
    return;
  }
  // Kart açıkken Boşluk ve oklar karttaki düğmelere aittir.
  if (stage.visible) return;
  if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) {
    e.preventDefault();
  }
  keys[e.code] = true;
});

window.addEventListener('keyup', e => {
  keys[e.code] = false;
});
window.addEventListener('blur', () => { padSteer = 0; Object.keys(keys).forEach(code => { keys[code] = false; }); });

// Dokunmatik butonlar
document.querySelectorAll('.steer-pad button').forEach(btn => {
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (game.status !== 'running') return;
    const steerDir = parseInt(btn.dataset.steer, 10);
    padSteer = steerDir;
    game = steer(game, steerDir * SCREEN_RIGHT);
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(type, () => { if (padSteer === Number(btn.dataset.steer)) padSteer = 0; });
  btn.addEventListener('contextmenu', e => e.preventDefault());
});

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
    Object.keys(keys).forEach(code => { keys[code] = false; });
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
    let steerDir = padSteer;
    if (keys['ArrowLeft'] || keys['KeyA']) steerDir -= 1;
    if (keys['ArrowRight'] || keys['KeyD']) steerDir += 1;

    const prevGems = game.gems;
    physics.advance(dt, seconds => { game = step(game, seconds, { steer: Math.sign(steerDir) * SCREEN_RIGHT }); });

    if (game.gems > prevGems) {
      audio.playGem();
    }
    audio.updateRolling(game.speed, game.ball.isGrounded);

    scoreEl.textContent = game.score;

    if (game.status === 'over') {
      if (game.ball.y < -5) {
        audio.playFall();
      } else {
        audio.playCrash();
      }
      records.submit({ bestScore: game.score, bestDistance: Math.floor(game.distance) });
      updateButtons();
      stage.showGameOver?.({
        score: game.score,
        bestScore: records.value.bestScore,
        details: [
          { label: 'Mesafe', value: `${Math.floor(game.distance)} m` },
          { label: 'Elmas', value: game.gems }
        ]
      });
    }
  }

  // 1. Top 3D Konumu ve Dönüşü
  if (ballGroup) {
    ballGroup.position.set(game.ball.x, game.ball.y, game.ball.z);
    ballMesh.rotation.x = game.ball.rollAngle;
    ballMesh.rotation.z = -game.ball.tilt;

    // Kamera Takibi
    const targetCamX = game.ball.x * 0.7;
    const targetCamY = Math.max(2.5, game.ball.y + 2.8);
    const targetCamZ = game.ball.z - 6.8;

    camera.position.x += (targetCamX - camera.position.x) * smoothing(0.12, dt);
    camera.position.y += (targetCamY - camera.position.y) * smoothing(0.15, dt);
    camera.position.z = targetCamZ;
    camera.lookAt(game.ball.x * 0.4, Math.max(0, game.ball.y), game.ball.z + 18);
  }

  // 2. Platformları Çiz
  const activeTrackIds = new Set(game.tracks.map(t => t.id));
  for (const [id, mesh] of trackMeshes) {
    if (!activeTrackIds.has(id)) {
      scene.remove(mesh);
      trackMeshes.delete(id);
    }
  }
  for (const track of game.tracks) {
    getOrCreateTrackMesh(track);
  }

  // 3. Engelleri Çiz
  const allObstacles = game.tracks.flatMap(t => t.obstacles);
  const activeObsIds = new Set(allObstacles.map(o => o.id));
  for (const [id, mesh] of obstacleMeshes) {
    if (!activeObsIds.has(id)) {
      scene.remove(mesh);
      obstacleMeshes.delete(id);
    }
  }
  for (const obs of allObstacles) {
    const mesh = getOrCreateObstacleMesh(obs);
    mesh.position.set(obs.x, obs.y, obs.z);
  }

  // 4. Elmasları Çiz ve Döndür
  const allGems = game.tracks.flatMap(t => t.gems);
  const activeGemIds = new Set(allGems.map(g => g.id));
  for (const [id, mesh] of gemMeshes) {
    if (!activeGemIds.has(id)) {
      scene.remove(mesh);
      gemMeshes.delete(id);
    }
  }
  for (const gem of allGems) {
    const mesh = getOrCreateGemMesh(gem);
    mesh.position.set(gem.x, gem.y, gem.z);
    if (game.status === 'running') mesh.rotation.y += dt * 3.5;
  }

  if (renderer && scene && camera) {
    renderer.render(scene, camera);
  }
}


try { init3D(); } catch (error) { renderer = null; console.error('3D sahne açılamadı:', error); }
if (renderer) {
  requestAnimationFrame(animate);
  stage.showStart();
} else {
  statusEl.textContent = '3D sahne açılamadı. Bağlantını ve tarayıcının WebGL desteğini kontrol edip sayfayı yenile.';
}

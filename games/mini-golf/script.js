import { createGame, start, pause, shoot, step, nextHole, aimFromDrag, turnAim, HOLES, BALL_RADIUS, HOLE_RADIUS, MAX_POWER } from './logic.js?v=202612231807';
import { audio } from './audio.js?v=202612231807';
import { createFixedStep, createRecords, isTyping, smoothing } from '../../game-runtime.js?v=202612231807';
import { createStage } from '../../game-stage.js?v=202612231807';

const canvas = document.getElementById('board');
const scoreEl = document.getElementById('score');
const bestScoreEl = document.getElementById('best-score');
const statusEl = document.getElementById('status');
const pauseBtn = document.getElementById('pause-button');
const newBtn = document.getElementById('new-game');
const soundBtn = document.getElementById('sound-button');
const holeBadgeEl = document.getElementById('hole-badge');
const parBadgeEl = document.getElementById('par-badge');
const aimHintEl = document.getElementById('aim-hint');

const saveStateEl = document.getElementById('save-state');
const records = createRecords({
  gameId: 'mini-golf',
  defaults: { bestStrokes: null },
  lowerIsBetter: ['bestStrokes'],
  onChange: best => { bestScoreEl.textContent = best.bestStrokes ?? '-'; },
  onStatus: message => { saveStateEl.textContent = message; }
});

let game = createGame();
let isSoundMuted = false;

// Sapan Çekme (Slingshot Drag) State
let isDragging = false;
let dragStartX = 0;
let dragStartY = 0;
let dragCurrentX = 0;
let dragCurrentY = 0;

// ---- THREE.JS 3D SAHNE KURULUMU -----------------------------------------------------------------
const THREE = window.THREE;
let renderer, scene, camera;
let ballMesh, flagGroup, courseGroup;
let aimLineMesh;

function init3D() {
  if (!THREE) return;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c1e15);

  const rect = canvas.getBoundingClientRect();
  const width = rect.width || 480;
  const height = rect.height || 640;

  camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 150);
  camera.position.set(0, 18, -4);
  camera.lookAt(0, 0, 10);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height, false);

  // Işıklandırma
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0xfff7e6, 0.9);
  dirLight.position.set(12, 25, 5);
  scene.add(dirLight);

  // 1. 3D Golf Topu
  const ballGeo = new THREE.SphereGeometry(BALL_RADIUS, 18, 18);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15 });
  ballMesh = new THREE.Mesh(ballGeo, ballMat);
  scene.add(ballMesh);

  // 2. Nişan Çizgisi
  const aimGeo = new THREE.BufferGeometry();
  aimGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
  const aimMat = new THREE.LineBasicMaterial({ color: 0x00d2d3, linewidth: 3 });
  aimLineMesh = new THREE.Line(aimGeo, aimMat);
  aimLineMesh.visible = false;
  scene.add(aimLineMesh);

  // 3. Bayrak Direği ve Delik
  flagGroup = new THREE.Group();

  // Delik çukuru
  const cupGeo = new THREE.CylinderGeometry(HOLE_RADIUS, HOLE_RADIUS, 0.2, 16);
  const cupMat = new THREE.MeshBasicMaterial({ color: 0x080f0a });
  const cup = new THREE.Mesh(cupGeo, cupMat);
  cup.position.y = 0.02;
  flagGroup.add(cup);

  // Direk
  const poleGeo = new THREE.CylinderGeometry(0.04, 0.04, 2.8, 8);
  const poleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 1.4;
  flagGroup.add(pole);

  // Kırmızı Bayrak
  const flagGeo = new THREE.BoxGeometry(0.7, 0.45, 0.04);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0xff4757, roughness: 0.3 });
  const flag = new THREE.Mesh(flagGeo, flagMat);
  flag.position.set(0.35, 2.5, 0);
  flagGroup.add(flag);

  scene.add(flagGroup);

  // 4. Saha Grubu
  courseGroup = new THREE.Group();
  scene.add(courseGroup);

  buildCourse3D();
}

function buildCourse3D() {
  if (!courseGroup) return;
  while (courseGroup.children.length > 0) {
    const old = courseGroup.children[0];
    courseGroup.remove(old);
    old.geometry.dispose();
    old.material.dispose();
  }

  const h = game.currentHole;
  const b = h.bounds;
  const cw = b.maxX - b.minX;
  const cd = b.maxZ - b.minZ;
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;

  // Çim Zemin (Fairway Felt)
  const floorGeo = new THREE.BoxGeometry(cw, 0.2, cd);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x16a085, roughness: 0.8 });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.set(cx, -0.1, cz);
  courseGroup.add(floor);

  // Çevreleyen Ahşap Duvarlar
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x53382c, roughness: 0.5 });
  const wallH = 0.5;
  const wallThick = 0.35;

  // Sol Duvar
  const leftW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, cd + wallThick * 2), wallMat);
  leftW.position.set(b.minX - wallThick / 2, wallH / 2, cz);
  courseGroup.add(leftW);

  // Sağ Duvar
  const rightW = new THREE.Mesh(new THREE.BoxGeometry(wallThick, wallH, cd + wallThick * 2), wallMat);
  rightW.position.set(b.maxX + wallThick / 2, wallH / 2, cz);
  courseGroup.add(rightW);

  // Ön Duvar
  const frontW = new THREE.Mesh(new THREE.BoxGeometry(cw, wallH, wallThick), wallMat);
  frontW.position.set(cx, wallH / 2, b.minZ - wallThick / 2);
  courseGroup.add(frontW);

  // Arka Duvar
  const backW = new THREE.Mesh(new THREE.BoxGeometry(cw, wallH, wallThick), wallMat);
  backW.position.set(cx, wallH / 2, b.maxZ + wallThick / 2);
  courseGroup.add(backW);

  // Engeller
  for (const obs of h.obstacles) {
    const obsGeo = new THREE.BoxGeometry(obs.w, 0.6, obs.d);
    const obsMat = new THREE.MeshStandardMaterial({ color: 0x8e44ad, roughness: 0.3 });
    const obsMesh = new THREE.Mesh(obsGeo, obsMat);
    obsMesh.position.set(obs.x, 0.3, obs.z);
    courseGroup.add(obsMesh);
  }

  // Bayrağı deliğe taşı
  flagGroup.position.set(h.hole.x, 0, h.hole.z);
}

// Sahne / Modal
const stage = createStage({
  root: document.querySelector('.board-frame'),
  title: '3D Mini Golf',
  kicker: 'OYUN ARASI 3D',
  rules: [
    { key: 'Topu Geriye Çek & Bırak', desc: 'Sapan gibi vuruş yönünü ve gücünü ayarla' },
    { key: 'Duvarlardan Sektir', desc: 'Engellerin etrafından deliğe ulaş' },
    { key: 'En Az Vuruşla Bitir', desc: 'Par skorunu geç ve şampiyon ol' }
  ],
  onStart: () => {
    game = start(game);
    updateHUD();
  },
  onRestart: () => {
    game = start(createGame());
    buildCourse3D();
    updateHUD();
  }
});

function updateHUD() {
  scoreEl.textContent = game.totalStrokes + game.strokes;
  if (holeBadgeEl) holeBadgeEl.textContent = `DELİK ${game.holeIndex + 1} / ${HOLES.length}`;
  if (parBadgeEl) parBadgeEl.textContent = `PAR ${game.currentHole.par}`;

  if (game.status === 'aiming') {
    statusEl.textContent = 'Vuruş yapmak için topu geri çek ve bırak.';
    if (aimHintEl) aimHintEl.textContent = 'Topu geri çekip bırakarak at';
  } else if (game.status === 'rolling') {
    statusEl.textContent = 'Top yuvarlanıyor...';
    if (aimHintEl) aimHintEl.textContent = '';
  } else if (game.status === 'holed') {
    statusEl.textContent = 'Tebrikler! Delik tamamlandı!';
  } else if (game.status === 'paused') {
    statusEl.textContent = 'Oyun duraklatıldı.';
    if (aimHintEl) aimHintEl.textContent = '';
  }
  const pauseLabel = pauseBtn.querySelector('span');
  if (pauseLabel) pauseLabel.textContent = game.status === 'paused' ? 'Devam' : 'Mola';
}

// Fare & Dokunmatik Sapan Mekaniği
canvas.addEventListener('pointerdown', e => {
  if (game.status !== 'aiming') return;
  const rect = canvas.getBoundingClientRect();
  isDragging = true;
  dragStartX = e.clientX - rect.left;
  dragStartY = e.clientY - rect.top;
  dragCurrentX = dragStartX;
  dragCurrentY = dragStartY;
  keyAim = null;
  drawAimLine(0, 0);
  aimLineMesh.visible = true;
});

// Dokunma yarıda kesilirse (kaydırma, bildirim, odak kaybı) vuruş yapılmaz.
function cancelDrag() {
  if (!isDragging) return;
  isDragging = false;
  aimLineMesh.visible = false;
}
window.addEventListener('pointercancel', cancelDrag);
window.addEventListener('blur', cancelDrag);

window.addEventListener('pointermove', e => {
  if (!isDragging) return;
  const rect = canvas.getBoundingClientRect();
  dragCurrentX = e.clientX - rect.left;
  dragCurrentY = e.clientY - rect.top;

  const { angle, power } = aimFromDrag(dragCurrentX - dragStartX, dragCurrentY - dragStartY);
  drawAimLine(angle, power);
});

function drawAimLine(angle, power) {
  if (!aimLineMesh) return;
  const pos = aimLineMesh.geometry.attributes.position.array;
  pos[0] = game.ball.x;
  pos[1] = BALL_RADIUS + 0.05;
  pos[2] = game.ball.z;
  pos[3] = game.ball.x + Math.cos(angle) * (power * 0.4);
  pos[4] = BALL_RADIUS + 0.05;
  pos[5] = game.ball.z + Math.sin(angle) * (power * 0.4);
  aimLineMesh.geometry.attributes.position.needsUpdate = true;
}

function hit(angle, power) {
  game = shoot(game, angle, power);
  audio.playSwing(power);
  updateHUD();
}

// Klavyeyle nişan: ← / → yön, ↑ / ↓ güç, Boşluk vuruş.
let keyAim = null;
function aimWithKey(code) {
  keyAim ||= { angle: Math.PI / 2, power: 9 };
  if (code === 'Space') {
    const { angle, power } = keyAim;
    keyAim = null;
    if (aimLineMesh) aimLineMesh.visible = false;
    hit(angle, power);
    return;
  }
  if (code === 'ArrowLeft') keyAim.angle = turnAim(keyAim.angle, -1);
  if (code === 'ArrowRight') keyAim.angle = turnAim(keyAim.angle, 1);
  if (code === 'ArrowUp') keyAim.power = Math.min(MAX_POWER, keyAim.power + 0.5);
  if (code === 'ArrowDown') keyAim.power = Math.max(1.5, keyAim.power - 0.5);
  if (aimLineMesh) aimLineMesh.visible = true;
  drawAimLine(keyAim.angle, keyAim.power);
  statusEl.textContent = `Güç %${Math.round((keyAim.power / MAX_POWER) * 100)}. Vurmak için Boşluk'a bas.`;
}

window.addEventListener('pointerup', () => {
  if (!isDragging) return;
  isDragging = false;
  aimLineMesh.visible = false;

  const dx = dragCurrentX - dragStartX;
  const dy = dragCurrentY - dragStartY;
  if (Math.hypot(dx, dy) > 15) {
    const { angle, power } = aimFromDrag(dx, dy);
    hit(angle, power);
  }
});

function togglePause() {
  if (game.status === 'aiming' || game.status === 'rolling' || game.status === 'holed') {
    game = pause(game);
    isDragging = false;
    if (aimLineMesh) aimLineMesh.visible = false;
    updateHUD();
    stage.showPause?.();
  } else if (game.status === 'paused') {
    game = pause(game);
    updateHUD();
    stage.close?.();
  }
}

window.addEventListener('keydown', event => {
  if (isTyping(event) || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.code === 'KeyP') {
    if (event.repeat) return;
    event.preventDefault();
    togglePause();
    return;
  }
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code) || stage.visible) return;
  // Odak bir düğmedeyse Boşluk o düğmeye aittir.
  if (event.code === 'Space' && event.target.closest?.('button, a, summary')) return;
  event.preventDefault();
  if (game.status === 'aiming' && !isDragging && !(event.code === 'Space' && event.repeat)) aimWithKey(event.code);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && (game.status === 'aiming' || game.status === 'rolling' || game.status === 'holed')) {
    game = pause(game);
    isDragging = false;
    if (aimLineMesh) aimLineMesh.visible = false;
    updateHUD();
    stage.showPause?.({ focus: false });
  }
});

pauseBtn.addEventListener('click', togglePause);
newBtn.addEventListener('click', () => {
  game = start(createGame());
  buildCourse3D();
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
let holedTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.1);
  lastTime = now;

  if (game.status === 'rolling') {
    const prevStatus = game.status;
    const prevSpeed = Math.hypot(game.ball.vx, game.ball.vz);
    physics.advance(dt, seconds => { game = step(game, seconds); });

    // Sekme sesi kontrolü (hız ani yön değiştirdiğinde)
    const newSpeed = Math.hypot(game.ball.vx, game.ball.vz);
    if (newSpeed < prevSpeed * 0.88 && newSpeed > 1.5) {
      audio.playBounce();
    }

    if (game.status === 'holed' && prevStatus !== 'holed') {
      audio.playHoleIn();
      holedTimer = 1.2;
    }
    updateHUD();
  }

  // Deliğe girdikten sonra sonraki deliğe geçiş
  if (game.status === 'holed') {
    holedTimer -= dt;
    if (holedTimer <= 0) {
      audio.playSuccess();
      game = nextHole(game);
      if (game.status === 'over') {
        records.submit({ bestStrokes: game.totalStrokes });
        stage.showGameOver?.({
          score: game.totalStrokes,
          bestScore: records.value.bestStrokes,
          details: [
            { label: 'Toplam Vuruş', value: game.totalStrokes },
            { label: 'Saha Parı', value: game.totalPar }
          ]
        });
      } else {
        buildCourse3D();
      }
      updateHUD();
    }
  }

  // 3D Top Konumlandırma
  if (ballMesh) {
    ballMesh.position.set(game.ball.x, game.ball.y, game.ball.z);
    ballMesh.rotation.x = game.ball.rollAngle;

    // Kamera yumuşak takibi
    const targetCamX = game.ball.x * 0.4;
    const targetCamZ = game.ball.z - 5.5;
    camera.position.x += (targetCamX - camera.position.x) * smoothing(0.08, dt);
    camera.position.z += (targetCamZ - camera.position.z) * smoothing(0.08, dt);
    camera.lookAt(game.ball.x * 0.2, 0.4, game.ball.z + 5);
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

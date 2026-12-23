import { LANES, VIEW, PLAYER_Y, CAR_LENGTH, CAR_WIDTH, TRAFFIC_SPEED, createGame, startGame, pauseGame, steer, steerToward, advance, score } from './logic.js?v=202612231714';
import { syncGameOnAccountChange } from '../../cloud-sync.js?v=202612231714';
import { createStage } from '../../game-stage.js?v=202612231714';
import { isTyping, smoothing } from '../../game-runtime.js?v=202612231714';
import { initAudio, setSoundEnabled, isSoundEnabled, updateAudioFrame, playCloseCall, playNitroIgnite, playCoin, playCrash } from './audio.js?v=202612231714';

/* global THREE */

const KEY = 'oyunarasi-araba-v1';
const canvas = document.querySelector('#board');
const frameElement = document.querySelector('.board-frame');
const statusElement = document.querySelector('#status');
const saveElement = document.querySelector('#save-state');
const stage = createStage();
const pauseButton = document.querySelector('#pause-button');
const soundButton = document.querySelector('#sound-button');
const scoreElement = document.querySelector('#score');
const bestElement = document.querySelector('#best-score');

// 3D Dünya Koordinat Dönüşümleri
const LANE_WIDTH_3D = 3.6; // Her şerit genişliği (metre)
const ROAD_WIDTH_3D = LANE_WIDTH_3D * LANES; // 4 şerit toplam 14.4m
const Z_SCALE = 1.35; // 2D y ekseni -> 3D Z ekseni ölçeği
const PLAYER_3D_Z = 0; // Oyuncu aracı Z = 0 noktasında

let records = { bestScore: 0, bestDistance: 0, runs: 0 };
let game = createGame();
let crashAt = 0;
let lastFrame = performance.now();
let lastShown = -1;
let prevNitro = false;

// Sürüş Girdileri
const inputs = {
  left: false,
  right: false,
  throttle: true,
  brake: false,
  nitro: false
};

// Fizik ve Animasyon Değişkenleri
let carRollAngle = 0;
let carSteerYaw = 0;
let cameraShake = 0;
let wheelSpin = 0;
let floatingTexts = [];

// 3D Three.js Değişkenleri
let renderer, scene, camera;
let roadSegments = [];
let playerGroup, frontWheels = [], rearWheels = [], brakeLamps = [], headlightsLight, brakeLightsLight;
let trafficMeshes = new Map(); // car ID/ref -> THREE.Group
let coinMeshes = new Map();
let exhaustParticles = [];
let exhaustDue = 0;
let exhaustShapes = null;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let crashDebris3D = [];
let skidDecals = [];

function loadRecords() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved?.records) records = mergeRecords(records, saved.records);
  } catch {}
}

function saveRecords() {
  try {
    localStorage.setItem(KEY, JSON.stringify({ records }));
    saveElement.textContent = 'Rekorların bu cihazda saklanıyor.';
  } catch {
    saveElement.textContent = 'Kayıt kullanılamıyor; bu oturumda oynamaya devam edebilirsin.';
  }
  cloudSync.save({ records });
}

function formatDistance(metres) {
  return metres >= 1000
    ? `${(metres / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 2 })} km`
    : `${Math.floor(metres)} m`;
}

// ---- 3D DÜNYA VE SAHNE KURULUMU -------------------------------------------------------------

// Sahneden çıkan nesnenin ekran kartında tuttuğu belleği de bırakır.
function discardMesh(object) {
  scene.remove(object);
  object.traverse(node => { node.geometry?.dispose(); node.material?.dispose(); });
}

function init3D() {
  if (typeof THREE === 'undefined') throw new Error('Three.js yüklenmedi');

  // 1. WebGL Renderer
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth || 360, canvas.clientHeight || 560, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // 2. Sahne ve Atmosferik Sis
  scene = new THREE.Scene();
  scene.background = new THREE.Color('#0d1117');
  scene.fog = new THREE.FogExp2('#0d1117', 0.0075);

  // 3. 3D Takip Kamerası (Chase Camera)
  const aspect = (canvas.clientWidth || 360) / (canvas.clientHeight || 560);
  camera = new THREE.PerspectiveCamera(58, aspect, 0.4, 280);
  camera.position.set(0, 3.8, 8.2);
  camera.lookAt(0, 1.4, -20);

  // 4. Işıklandırma
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.65);
  scene.add(ambientLight);

  const sunLight = new THREE.DirectionalLight(0xfff4e0, 0.85);
  sunLight.position.set(12, 35, 10);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 0.5;
  sunLight.shadow.camera.far = 120;
  sunLight.shadow.camera.left = -20;
  sunLight.shadow.camera.right = 20;
  sunLight.shadow.camera.top = 40;
  sunLight.shadow.camera.bottom = -20;
  scene.add(sunLight);

  // 5. 3D Otoyol Segmentleri
  createRoadSegments();

  // 6. Oyuncunun 3D Spor Arabası
  playerGroup = create3DPlayerCar();
  scene.add(playerGroup);
}

// 3D Otoyol: İlerledikçe kayan ve sonsuz döngü oluşturan yol parçaları
function createRoadSegments() {
  const segmentLength = 40;
  const numSegments = 6; // Toplam 240 metre yol

  const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH_3D, segmentLength);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.88, metalness: 0.1 });

  const grassGeo = new THREE.PlaneGeometry(60, segmentLength);
  const grassMat = new THREE.MeshStandardMaterial({ color: 0x163824, roughness: 0.95 });

  for (let i = 0; i < numSegments; i++) {
    const segment = new THREE.Group();
    const zPos = -i * segmentLength;

    // Asfalt Yol
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.receiveShadow = true;
    segment.add(roadMesh);

    // Sol & Sağ Çim Zemin
    const leftGrass = new THREE.Mesh(grassGeo, grassMat);
    leftGrass.rotation.x = -Math.PI / 2;
    leftGrass.position.x = -ROAD_WIDTH_3D / 2 - 30;
    leftGrass.position.y = -0.05;
    segment.add(leftGrass);

    const rightGrass = new THREE.Mesh(grassGeo, grassMat);
    rightGrass.rotation.x = -Math.PI / 2;
    rightGrass.position.x = ROAD_WIDTH_3D / 2 + 30;
    rightGrass.position.y = -0.05;
    segment.add(rightGrass);

    // Kırmızı-Beyaz 3D Yarış Bordürleri (Kerbs)
    const kerbGeo = new THREE.BoxGeometry(0.55, 0.12, segmentLength);
    const kerbMatRed = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 });
    const kerbLeft = new THREE.Mesh(kerbGeo, kerbMatRed);
    kerbLeft.position.set(-ROAD_WIDTH_3D / 2 - 0.28, 0.06, 0);
    segment.add(kerbLeft);

    const kerbRight = new THREE.Mesh(kerbGeo, kerbMatRed);
    kerbRight.position.set(ROAD_WIDTH_3D / 2 + 0.28, 0.06, 0);
    segment.add(kerbRight);

    // Yol Kenarı Metal Bariyerleri (Guardrails)
    const railGeo = new THREE.BoxGeometry(0.16, 0.5, segmentLength);
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });
    const railLeft = new THREE.Mesh(railGeo, railMat);
    railLeft.position.set(-ROAD_WIDTH_3D / 2 - 0.8, 0.35, 0);
    segment.add(railLeft);

    const railRight = new THREE.Mesh(railGeo, railMat);
    railRight.position.set(ROAD_WIDTH_3D / 2 + 0.8, 0.35, 0);
    segment.add(railRight);

    // 3D Kesikli Şerit Çizgileri
    const dashLength = 4;
    const dashSpacing = 8;
    const dashCount = Math.floor(segmentLength / dashSpacing);
    const dashGeo = new THREE.PlaneGeometry(0.18, dashLength);
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

    for (let l = 1; l < LANES; l++) {
      const lineX = -ROAD_WIDTH_3D / 2 + l * LANE_WIDTH_3D;
      for (let d = 0; d < dashCount; d++) {
        const dashMesh = new THREE.Mesh(dashGeo, dashMat);
        dashMesh.rotation.x = -Math.PI / 2;
        dashMesh.position.set(lineX, 0.01, -segmentLength / 2 + d * dashSpacing + dashLength / 2);
        segment.add(dashMesh);
      }
    }

    // Sokak Lambası Direği (Her segmentte birer tane)
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6 });
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.set(-ROAD_WIDTH_3D / 2 - 1.8, 3, 0);
    segment.add(pole);

    const armGeo = new THREE.BoxGeometry(2.2, 0.1, 0.1);
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(-ROAD_WIDTH_3D / 2 - 0.8, 5.8, 0);
    segment.add(arm);

    // Lamba Başlığı (Parlayan Işık)
    const lampHeadGeo = new THREE.BoxGeometry(0.4, 0.12, 0.3);
    const lampHeadMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const lampHead = new THREE.Mesh(lampHeadGeo, lampHeadMat);
    lampHead.position.set(-ROAD_WIDTH_3D / 2 + 0.2, 5.75, 0);
    segment.add(lampHead);

    segment.position.z = zPos;
    scene.add(segment);
    roadSegments.push({ group: segment, length: segmentLength });
  }
}

// ---- 3D SPOR ARABA MODELİ (OYUNCU) -----------------------------------------------------------

function create3DPlayerCar() {
  const car = new THREE.Group();

  // 1. Ana Şasi Gövdesi (Aerodinamik Spor Araba)
  const bodyGeo = new THREE.BoxGeometry(1.9, 0.55, 4.4);
  const redPaint = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    metalness: 0.65,
    roughness: 0.25
  });
  const body = new THREE.Mesh(bodyGeo, redPaint);
  body.position.y = 0.52;
  body.castShadow = true;
  body.receiveShadow = true;
  car.add(body);

  // 2. Kabin / Camlar (Tapered Kokpit)
  const cabinGeo = new THREE.BoxGeometry(1.5, 0.5, 2.2);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.8
  });
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 0.95, -0.2);
  cabin.castShadow = true;
  car.add(cabin);

  // 3. Tavan Çıtası
  const roofGeo = new THREE.BoxGeometry(1.4, 0.08, 1.8);
  const roof = new THREE.Mesh(roofGeo, redPaint);
  roof.position.set(0, 1.22, -0.2);
  car.add(roof);

  // 4. Arka Rüzgarlık (Spoiler)
  const spoilerWingGeo = new THREE.BoxGeometry(2.0, 0.08, 0.4);
  const darkAeroMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.4 });
  const wing = new THREE.Mesh(spoilerWingGeo, darkAeroMat);
  wing.position.set(0, 1.15, 1.9);
  car.add(wing);

  const strutGeo = new THREE.BoxGeometry(0.06, 0.4, 0.1);
  const strutL = new THREE.Mesh(strutGeo, darkAeroMat);
  strutL.position.set(-0.65, 0.95, 1.9);
  car.add(strutL);
  const strutR = new THREE.Mesh(strutGeo, darkAeroMat);
  strutR.position.set(0.65, 0.95, 1.9);
  car.add(strutR);

  // 5. Tekerlekler (Geniş Tabanlı Kauçuk + Jant)
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.32, 16);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

  frontWheels = [];
  rearWheels = [];

  const wheelPositions = [
    [-1.02, 0.38, -1.35, true],  // Ön Sol
    [1.02, 0.38, -1.35, true],   // Ön Sağ
    [-1.02, 0.38, 1.35, false],  // Arka Sol
    [1.02, 0.38, 1.35, false]    // Arka Sağ
  ];

  wheelPositions.forEach(([x, y, z, isFront]) => {
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(x, y, z);

    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    wheelGroup.add(tire);

    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.33, 8);
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    wheelGroup.add(rim);

    car.add(wheelGroup);
    if (isFront) frontWheels.push(wheelGroup);
    else rearWheels.push(wheelGroup);
  });

  // 6. Farlar (Ön Xenon Işıklar)
  const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const headlightGeo = new THREE.BoxGeometry(0.32, 0.12, 0.08);

  const headL = new THREE.Mesh(headlightGeo, headlightMat);
  headL.position.set(-0.68, 0.58, -2.2);
  car.add(headL);
  const headR = new THREE.Mesh(headlightGeo, headlightMat);
  headR.position.set(0.68, 0.58, -2.2);
  car.add(headR);

  // Yolu aydınlatan Spot Işık
  headlightsLight = new THREE.SpotLight(0xfef08a, 1.8, 45, Math.PI / 5, 0.4, 1.2);
  headlightsLight.position.set(0, 0.6, -2.0);
  headlightsLight.target.position.set(0, 0, -22);
  car.add(headlightsLight);
  car.add(headlightsLight.target);

  // 7. Stop Lambaları (Fren Haloları)
  const brakeMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const brakeLampGeo = new THREE.BoxGeometry(0.36, 0.14, 0.08);

  const brakeL = new THREE.Mesh(brakeLampGeo, brakeMat);
  brakeL.position.set(-0.65, 0.62, 2.2);
  car.add(brakeL);
  const brakeR = new THREE.Mesh(brakeLampGeo, brakeMat);
  brakeR.position.set(0.65, 0.62, 2.2);
  car.add(brakeR);
  brakeLamps = [brakeL, brakeR];

  brakeLightsLight = new THREE.PointLight(0xef4444, 0, 8);
  brakeLightsLight.position.set(0, 0.6, 2.8);
  car.add(brakeLightsLight);

  return car;
}

// ---- 3D TRAFİK ARAÇLARI ---------------------------------------------------------------------

function create3DTrafficCar(model, colorIndex) {
  const car = new THREE.Group();
  const colors = [0x2563eb, 0xeab308, 0x16a34a, 0x9333ea, 0xf1f5f9];
  const paintColor = colors[colorIndex % colors.length];

  const paintMat = new THREE.MeshStandardMaterial({ color: paintColor, roughness: 0.35, metalness: 0.5 });
  const darkGlass = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  if (model === 1) {
    // SUV Modeli
    const bodyGeo = new THREE.BoxGeometry(2.0, 0.8, 4.4);
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.position.y = 0.7;
    body.castShadow = true;
    car.add(body);

    const cabinGeo = new THREE.BoxGeometry(1.7, 0.65, 2.8);
    const cabin = new THREE.Mesh(cabinGeo, darkGlass);
    cabin.position.set(0, 1.3, -0.1);
    car.add(cabin);
  } else {
    // Sedan / Coupe
    const bodyGeo = new THREE.BoxGeometry(1.85, 0.52, 4.2);
    const body = new THREE.Mesh(bodyGeo, paintMat);
    body.position.y = 0.5;
    body.castShadow = true;
    car.add(body);

    const cabinGeo = new THREE.BoxGeometry(1.45, 0.48, 2.1);
    const cabin = new THREE.Mesh(cabinGeo, darkGlass);
    cabin.position.set(0, 0.9, -0.2);
    car.add(cabin);
  }

  // 4 Tekerlek
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 12);
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
  [
    [-0.98, 0.35, -1.3],
    [0.98, 0.35, -1.3],
    [-0.98, 0.35, 1.3],
    [0.98, 0.35, 1.3]
  ].forEach(([x, y, z]) => {
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.position.set(x, y, z);
    car.add(tire);
  });

  // Stop Lambaları
  const stopMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const stopGeo = new THREE.BoxGeometry(0.3, 0.12, 0.06);
  const sL = new THREE.Mesh(stopGeo, stopMat);
  sL.position.set(-0.6, 0.6, 2.12);
  car.add(sL);
  const sR = new THREE.Mesh(stopGeo, stopMat);
  sR.position.set(0.6, 0.6, 2.12);
  car.add(sR);

  return car;
}

// 3D Dönen Altın Jeton
function create3DCoin() {
  const group = new THREE.Group();
  const coinGeo = new THREE.CylinderGeometry(0.65, 0.65, 0.14, 20);
  const coinMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    metalness: 0.9,
    roughness: 0.2,
    emissive: 0xca8a04,
    emissiveIntensity: 0.25
  });
  const coin = new THREE.Mesh(coinGeo, coinMat);
  coin.rotation.x = Math.PI / 2;
  group.add(coin);
  group.position.y = 0.9;
  return group;
}

// ---- 3D EFEKTLER VE PARTİKÜLLER -------------------------------------------------------------

function emit3DExhaust(pos, isNitro) {
  const count = isNitro ? 4 : 1;
  exhaustShapes ||= { nitro: new THREE.SphereGeometry(0.16, 6, 6), smoke: new THREE.SphereGeometry(0.1, 6, 6) };
  for (let i = 0; i < count; i++) {
    const col = isNitro ? (Math.random() > 0.4 ? 0x38bdf8 : 0xf97316) : 0x94a3b8;
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: isNitro ? 0.9 : 0.5 });
    const p = new THREE.Mesh(isNitro ? exhaustShapes.nitro : exhaustShapes.smoke, mat);

    // Çift egzoz çıkışı
    const side = Math.random() > 0.5 ? -0.45 : 0.45;
    p.position.set(pos.x + side, pos.y + 0.35, pos.z + 2.2);

    scene.add(p);
    exhaustParticles.push({
      mesh: p,
      life: 1.0,
      decay: isNitro ? 0.08 : 0.04,
      vx: (Math.random() - 0.5) * 0.4,
      vy: 0.2 + Math.random() * 0.3,
      vz: isNitro ? 5 + Math.random() * 4 : 2 + Math.random() * 2
    });
  }
}

function spawn3DCrashDebris(pos) {
  for (let i = 0; i < 28; i++) {
    const geo = new THREE.BoxGeometry(0.3 + Math.random() * 0.4, 0.2 + Math.random() * 0.3, 0.3 + Math.random() * 0.5);
    const colors = [0xdc2626, 0xef4444, 0x1e293b, 0xe2e8f0, 0xf59e0b];
    const mat = new THREE.MeshStandardMaterial({ color: colors[Math.floor(Math.random() * colors.length)] });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);

    const ang = Math.random() * Math.PI * 2;
    const spd = 4 + Math.random() * 9;
    scene.add(mesh);
    crashDebris3D.push({
      mesh,
      vx: Math.cos(ang) * spd,
      vy: 3 + Math.random() * 7,
      vz: Math.sin(ang) * spd,
      rx: Math.random() * 0.2,
      ry: Math.random() * 0.2,
      rz: Math.random() * 0.2,
      life: 1.0
    });
  }
}

// ---- YENİDEN BOYUTLANDIRMA ------------------------------------------------------------------

function resize() {
  const fullscreen = frameElement.closest('.play-panel')?.classList.contains('is-fullscreen');
  const mobile = window.matchMedia('(max-width: 760px)').matches;
  const available = Math.max(1, frameElement.clientWidth - (mobile ? 24 : 28));
  let h, w;

  if (fullscreen) {
    const rect = canvas.getBoundingClientRect();
    w = Math.max(1, rect.width);
    h = Math.max(1, rect.height);
  } else if (mobile) {
    w = Math.min(available, 440);
    h = Math.max(260, Math.min(w * 1.5, window.innerHeight - 300));
  } else {
    h = Math.max(300, Math.min(640, window.innerHeight - 330));
    w = Math.min(available, h * 0.68);
  }

  canvas.style.width = `${Math.round(w)}px`;
  canvas.style.height = `${Math.round(h)}px`;

  if (renderer && camera) {
    renderer.setSize(Math.round(w), Math.round(h), false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}

// ---- 3D OYUN DÖNGÜSÜ (FRAME) ----------------------------------------------------------------

function frame(now) {
  const elapsed = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;

  if (renderer && scene && camera) {
    if (game.status === 'playing') {
      const inputState = {
        throttle: inputs.throttle ? 1 : 0,
        brake: inputs.brake ? 1 : 0,
        nitro: inputs.nitro ? 1 : 0
      };

      if (inputs.nitro && !prevNitro && (game.nitro || 0) > 0) {
        playNitroIgnite();
      }
      prevNitro = inputs.nitro;

      game = advance(game, elapsed, inputState);

      // Event Kontrolleri (Makas & Jeton)
      if (elapsed > 0 && game.recentEvents.length) {
        for (const ev of game.recentEvents) {
          if (ev.type === 'makas') {
            playCloseCall();
            floatingTexts.push({
              text: `MAKAS! +${ev.points}${ev.combo > 1 ? ` (x${ev.combo})` : ''}`,
              color: '#fde047',
              life: 1.0,
              maxLife: 1.0
            });
          } else if (ev.type === 'coin') {
            playCoin();
            floatingTexts.push({
              text: `+${ev.points}`,
              color: '#facc15',
              life: 0.8,
              maxLife: 0.8
            });
          }
        }
      }

      // Oyuncu 3D Konumu ve Fiziği
      const target3DX = (game.x - 1.5) * LANE_WIDTH_3D;
      playerGroup.position.x = target3DX;
      playerGroup.position.z = PLAYER_3D_Z;

      // Gövde Yatma (Body-Roll) & Direksiyon Açısı
      const deltaLane = (game.lane - game.x);
      const targetRoll = deltaLane * -0.22;
      carRollAngle += (targetRoll - carRollAngle) * smoothing(0.25, elapsed);
      playerGroup.rotation.z = carRollAngle;
      playerGroup.rotation.y = deltaLane * -0.15;

      // Ön Tekerleklerin Dönüş Açısı
      const steerAngle = Math.max(-0.4, Math.min(0.4, deltaLane * -0.5));
      frontWheels.forEach(w => { w.rotation.y = steerAngle; });

      // Tekerleklerin Yol İle Dönmesi
      wheelSpin += game.speed * elapsed * 2.8;
      frontWheels.concat(rearWheels).forEach(w => {
        const tire = w.children[0];
        if (tire) tire.rotation.x = wheelSpin;
      });

      // Fren Lambaları
      const isBraking = Boolean(inputs.brake && game.speed > 10);
      brakeLamps.forEach(lamp => {
        lamp.material.color.setHex(isBraking ? 0xff0000 : 0xaa1111);
      });
      if (brakeLightsLight) {
        brakeLightsLight.intensity = isBraking ? 2.5 : 0;
      }

      // Egzoz Partikülleri
      for (exhaustDue += elapsed * 60; exhaustDue >= 1; exhaustDue -= 1) emit3DExhaust(playerGroup.position, game.isNitroActive);

      // Ses Senkronizasyonu
      const speedKmh = Math.round(game.speed * 3.6);
      const isDrifting = Math.abs(carRollAngle) > 0.08 && game.speed > 25;
      updateAudioFrame(speedKmh, inputs.throttle ? 1 : 0, inputs.brake, isDrifting, true);

      // Yol Segmentlerinin Geriye Kaydırılması
      const approachDist = (game.speed - TRAFFIC_SPEED) * elapsed;
      roadSegments.forEach(seg => {
        seg.group.position.z += approachDist;
        if (seg.group.position.z > 40) {
          seg.group.position.z -= seg.length * roadSegments.length;
        }
      });

      // 3D Trafik Araçlarının Güncellenmesi
      update3DTraffic();

      // 3D Jetonların Güncellenmesi
      update3DCoins(now);

      // Kamera Dinamiği (Speed FOV & Chase)
      const targetFOV = reducedMotion.matches ? 58 : game.isNitroActive ? 68 : Math.min(66, 58 + (game.speed - 22) * 0.25);
      camera.fov += (targetFOV - camera.fov) * smoothing(0.1, elapsed);
      camera.updateProjectionMatrix();

      camera.position.x = playerGroup.position.x * 0.65;
      camera.position.z = playerGroup.position.z + (game.isNitroActive ? 7.6 : 8.4);
      camera.position.y = 3.6 + (inputs.brake ? -0.15 : 0);
      camera.rotation.z = reducedMotion.matches ? 0 : -carRollAngle * 0.35;

      if (game.status === 'over') {
        finishRun();
        renderOverlay();
      }
    } else {
      updateAudioFrame(0, 0, false, false, false);
    }

    // Egzoz Partiküllerini İlerlet
    update3DExhaust(elapsed);

    // Kaza Enkazını İlerlet
    update3DCrash(elapsed);

    // 3D Sahneyi Render Et
    renderer.render(scene, camera);
  }

  showScore();
  draw2DOverlayHUD(elapsed);
  requestAnimationFrame(frame);
}

// 3D Trafik Senkronizasyonu
function update3DTraffic() {
  const currentCars = new Set();

  game.cars.forEach(car => {
    currentCars.add(car.id);
    let mesh = trafficMeshes.get(car.id);
    if (!mesh) {
      mesh = create3DTrafficCar(car.model || 0, car.color || 0);
      scene.add(mesh);
      trafficMeshes.set(car.id, mesh);
    }

    // 2D y pozisyonunu (0..100) 3D Z pozisyonuna dönüştür
    const targetX = (car.lane - 1.5) * LANE_WIDTH_3D;
    const targetZ = -(PLAYER_Y - car.y) * Z_SCALE;

    mesh.position.set(targetX, 0, targetZ);
  });

  // Ekrandan çıkan araçları sahneden kaldır
  for (const [id, mesh] of trafficMeshes.entries()) {
    if (!currentCars.has(id)) {
      discardMesh(mesh);
      trafficMeshes.delete(id);
    }
  }
}

// 3D Jeton Senkronizasyonu
function update3DCoins(now) {
  const currentPickups = new Set();

  game.pickups.forEach(pickup => {
    currentPickups.add(pickup.id);
    let mesh = coinMeshes.get(pickup.id);
    if (!mesh) {
      mesh = create3DCoin();
      scene.add(mesh);
      coinMeshes.set(pickup.id, mesh);
    }

    const targetX = (pickup.lane - 1.5) * LANE_WIDTH_3D;
    const targetZ = -(PLAYER_Y - pickup.y) * Z_SCALE;

    mesh.position.set(targetX, 0.9 + Math.sin(now * 0.006 + pickup.id) * 0.2, targetZ);
    mesh.rotation.y = now * 0.003;
  });

  for (const [id, mesh] of coinMeshes.entries()) {
    if (!currentPickups.has(id)) {
      discardMesh(mesh);
      coinMeshes.delete(id);
    }
  }
}

function update3DExhaust(elapsed) {
  for (let i = exhaustParticles.length - 1; i >= 0; i--) {
    const p = exhaustParticles[i];
    p.life -= p.decay * elapsed * 60;
    p.mesh.position.x += p.vx * elapsed;
    p.mesh.position.y += p.vy * elapsed;
    p.mesh.position.z += p.vz * elapsed;
    p.mesh.material.opacity = p.life;
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.material.dispose();
      exhaustParticles.splice(i, 1);
    }
  }
}

function update3DCrash(elapsed) {
  for (let i = crashDebris3D.length - 1; i >= 0; i--) {
    const d = crashDebris3D[i];
    d.life -= 1.2 * elapsed;
    d.mesh.position.x += d.vx * elapsed;
    d.mesh.position.y += d.vy * elapsed;
    d.mesh.position.z += d.vz * elapsed;
    d.vy -= 9.8 * elapsed; // Yerçekimi
    if (d.mesh.position.y < 0.2) {
      d.mesh.position.y = 0.2;
      d.vy = -d.vy * 0.4;
    }
    d.mesh.rotation.x += d.rx * elapsed * 60;
    d.mesh.rotation.y += d.ry * elapsed * 60;
    d.mesh.rotation.z += d.rz * elapsed * 60;

    if (d.life <= 0) {
      discardMesh(d.mesh);
      crashDebris3D.splice(i, 1);
    }
  }
}

// 2D Arcade HUD (Canvas üstüne 2D arayüz çizimi)
let hudMarkup = '';
function draw2DOverlayHUD(elapsed) {
  const overlay = canvas.nextElementSibling;
  let hud = document.querySelector('#arcade-3d-hud');
  if (!hud) {
    hud = document.createElement('div');
    hud.id = 'arcade-3d-hud';
    hud.style.cssText = `
      position: absolute; inset: 0; pointer-events: none;
      display: flex; flex-direction: column; justify-content: space-between;
      padding: 12px; font-family: 'Fredoka', sans-serif;
    `;
    canvas.parentElement.style.position = 'relative';
    canvas.parentElement.appendChild(hud);
  }

  const speedKmh = Math.round(game.speed * 3.6);
  const nitroPct = Math.round(game.nitro || 0);

  const markup = `
    <div style="display:flex; justify-content:space-between; align-items:flex-start;">
      <!-- Hız Göstergesi -->
      <div style="background:rgba(15,23,42,0.85); backdrop-filter:blur(6px); border:1px solid rgba(255,255,255,0.18); border-radius:12px; padding:6px 14px; box-shadow:0 4px 10px rgba(0,0,0,0.4);">
        <span style="font-size:22px; font-weight:900; color:${speedKmh > 140 ? '#ef4444' : speedKmh > 95 ? '#38bdf8' : '#fff'};">${speedKmh}</span>
        <small style="font-size:11px; font-weight:700; color:#94a3b8; margin-left:4px;">KM/SA</small>
      </div>

      <!-- Nitro Barı -->
      <div style="display:flex; flex-direction:column; align-items:center; gap:3px;">
        <div style="width:110px; height:18px; background:rgba(15,23,42,0.85); border-radius:999px; border:1px solid rgba(255,255,255,0.18); padding:2px; overflow:hidden;">
          <div style="width:${nitroPct}%; height:100%; border-radius:999px; background:${game.isNitroActive ? 'linear-gradient(90deg, #f97316, #ef4444)' : 'linear-gradient(90deg, #06b6d4, #38bdf8)'}; transition:width .1s;"></div>
        </div>
        <span style="font-size:10px; font-weight:800; color:${game.isNitroActive ? '#f97316' : '#38bdf8'}; letter-spacing:.05em;">
          ${game.isNitroActive ? '⚡ NİTRO AKTİF!' : 'NİTRO (BOŞLUK)'}
        </span>
      </div>

      <!-- Jeton -->
      <div style="background:rgba(15,23,42,0.85); backdrop-filter:blur(6px); border:1px solid rgba(255,255,255,0.18); border-radius:12px; padding:6px 14px; box-shadow:0 4px 10px rgba(0,0,0,0.4); font-size:16px; font-weight:900; color:#facc15;">
        ★ ${game.coins}
      </div>
    </div>

    <!-- Makas & Kombo Bildirimleri -->
    <div style="text-align:center; min-height:36px;">
      ${floatingTexts.map(ft => `<div style="font-size:20px; font-weight:900; color:${ft.color}; text-shadow:0 2px 8px rgba(0,0,0,0.8);">${ft.text}</div>`).join('')}
    </div>
  `;
  // Gösterge yalnızca değiştiğinde yeniden kurulur.
  if (markup !== hudMarkup) { hudMarkup = markup; hud.innerHTML = markup; }

  // Uçan metinlerin ömrünü azalt
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    floatingTexts[i].life -= 1.8 * elapsed;
    if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
  }
}

// ---- OYUN AKIŞI VE MODALLER -----------------------------------------------------------------

function renderOverlay() {
  const points = score(game);
  pauseButton.disabled = game.status === 'over';
  pauseButton.querySelector('span').textContent = { ready: 'Başla', paused: 'Devam et' }[game.status] || 'Duraklat';
  const stats = [
    ['Mesafe', formatDistance(game.distance)],
    ['Jeton', game.coins],
    ['Puan', points.toLocaleString('tr-TR')]
  ];

  if (game.status === 'ready') {
    stage.show({
      kind: 'start',
      kicker: '3D ARABA YARIŞI',
      title: 'Gerçek 3D Otoyol!',
      copy: 'A/D ile şerit değiştirip virajlara yat, W ile gazla, S ile fren yap. Araçların dibinden MAKAS at ve Boşluk ile Nitro bas!',
      actions: [{ label: 'Yarışa Başla', primary: true, onClick: play }]
    });
  } else if (game.status === 'paused') {
    stage.show({
      kind: 'pause',
      kicker: 'DURAKLATILDI',
      title: 'Mola',
      stats,
      actions: [
        { label: 'Devam et', primary: true, onClick: play },
        { label: 'Yeni yarış', onClick: newGame }
      ]
    });
  } else if (game.status === 'over' && performance.now() - crashAt >= 700) {
    stage.show({
      kind: 'result',
      kicker: 'KAZA YAPTI!',
      title: 'Yarış Sona Erdi!',
      stats,
      record: points > 0 && points >= records.bestScore,
      actions: [{ label: 'Tekrar Yarış', primary: true, onClick: play }]
    });
  } else {
    stage.hide();
  }
}

function showScore() {
  const points = score(game);
  if (points === lastShown) return;
  lastShown = points;
  scoreElement.textContent = points.toLocaleString('tr-TR');
  bestElement.textContent = Math.max(records.bestScore, points).toLocaleString('tr-TR');
}

function finishRun() {
  crashAt = performance.now();
  playCrash();
  if (playerGroup) {
    spawn3DCrashDebris(playerGroup.position);
    playerGroup.position.y = -100; // Çarpışınca gizle
  }

  const points = score(game);
  const newRecord = points > records.bestScore;
  records = {
    bestScore: Math.max(records.bestScore, points),
    bestDistance: Math.max(records.bestDistance, Math.floor(game.distance)),
    runs: records.runs + 1
  };
  saveRecords();
  statusElement.textContent = `Kaza! ${formatDistance(game.distance)} yol, ${points.toLocaleString('tr-TR')} puan.${newRecord ? ' Yeni rekor!' : ''}`;
  if (navigator.vibrate) navigator.vibrate([100, 50, 120]);
  setTimeout(renderOverlay, 720);
}

function play() {
  initAudio();
  if (game.status === 'over') { newGame(); return; }
  game = startGame(game);
  statusElement.textContent = '3D Otoyoldasın! Gaza bas, makas at, rekoru kır.';
  renderOverlay();
}

function releaseInputs() {
  Object.assign(inputs, { left: false, right: false, throttle: true, brake: false, nitro: false });
  prevNitro = false;
  document.querySelectorAll('.steer-pad .pressed').forEach(button => button.classList.remove('pressed'));
}

function pause() {
  releaseInputs();
  if (game.status !== 'playing') return;
  game = pauseGame(game);
  // Sekme gizliyken çizim döngüsü durur; motor sesi burada kesilmezse çalmaya devam eder.
  updateAudioFrame(0, 0, false, false, false);
  statusElement.textContent = 'Oyun duraklatıldı.';
  renderOverlay();
}

function newGame() {
  initAudio();
  game = startGame(createGame());
  lastShown = -1;
  exhaustParticles.forEach(p => { scene.remove(p.mesh); p.mesh.material.dispose(); });
  exhaustParticles = [];
  crashDebris3D.forEach(d => discardMesh(d.mesh));
  crashDebris3D = [];
  floatingTexts = [];
  // Kimlikler her yarışta baştan başlar; önceki yarışın araçları yenilerinin yerine geçmesin.
  for (const meshes of [trafficMeshes, coinMeshes]) {
    meshes.forEach(mesh => discardMesh(mesh));
    meshes.clear();
  }
  if (playerGroup) {
    playerGroup.position.set(0, 0, PLAYER_3D_Z);
    playerGroup.rotation.set(0, 0, 0);
  }
  statusElement.textContent = 'Yeni 3D yarış başladı!';
  renderOverlay();
}

function turn(direction) {
  if (game.status === 'ready' || game.status === 'paused') { play(); return; }
  game = steer(game, direction);
}

// ---- KONTROL VE ETKİLEŞİM -------------------------------------------------------------------

document.addEventListener('keydown', event => {
  if (isTyping(event) || event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key.toLocaleLowerCase('tr-TR');

  if (key === 'arrowleft' || key === 'a') {
    event.preventDefault();
    if (!inputs.left && !event.repeat) { inputs.left = true; turn(-1); }
  } else if (key === 'arrowright' || key === 'd') {
    event.preventDefault();
    if (!inputs.right && !event.repeat) { inputs.right = true; turn(1); }
  } else if (key === 'arrowup' || key === 'w') {
    event.preventDefault();
    inputs.throttle = true;
    inputs.brake = false;
  } else if (key === 'arrowdown' || key === 's') {
    event.preventDefault();
    inputs.brake = true;
    inputs.throttle = false;
  } else if (key === ' ') {
    event.preventDefault();
    if (game.status === 'ready' || game.status === 'paused') {
      if (!event.repeat) play();
    } else if (game.status === 'playing') {
      inputs.nitro = true;
    }
  } else if ((key === 'p' || key === 'escape') && !event.repeat) {
    if (game.status === 'playing') { event.preventDefault(); pause(); }
    else if (key === 'p' && game.status === 'paused') play();
  }
});

document.addEventListener('keyup', event => {
  const key = event.key.toLocaleLowerCase('tr-TR');
  if (key === 'arrowleft' || key === 'a') inputs.left = false;
  else if (key === 'arrowright' || key === 'd') inputs.right = false;
  else if (key === 'arrowup' || key === 'w') inputs.throttle = true;
  else if (key === 'arrowdown' || key === 's') { inputs.brake = false; inputs.throttle = true; }
  else if (key === ' ') inputs.nitro = false;
});

// Dokunmatik Kontroller
let pointerBrake = false;
canvas.addEventListener('pointerdown', event => {
  event.preventDefault();
  initAudio();
  const rect = canvas.getBoundingClientRect();
  const clickX = event.clientX - rect.left;
  const clickY = event.clientY - rect.top;

  if (clickY > rect.height * 0.8) {
    pointerBrake = true;
    inputs.brake = true;
    inputs.throttle = false;
  } else {
    turn(clickX < rect.width / 2 ? -1 : 1);
  }
});

// Parmak yolun dışında kalksa da fren bırakılır.
function releasePointerBrake() {
  if (!pointerBrake) return;
  pointerBrake = false;
  inputs.brake = false;
  inputs.throttle = true;
}
window.addEventListener('pointerup', releasePointerBrake);
window.addEventListener('pointercancel', releasePointerBrake);

const nitroButton = document.querySelector('.steer-pad [data-nitro]');
nitroButton.addEventListener('pointerdown', event => {
  event.preventDefault();
  initAudio();
  if (game.status === 'ready' || game.status === 'paused') { play(); return; }
  nitroButton.classList.add('pressed');
  inputs.nitro = true;
});
for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
  nitroButton.addEventListener(type, () => { nitroButton.classList.remove('pressed'); inputs.nitro = false; });
}
nitroButton.addEventListener('contextmenu', event => event.preventDefault());

document.querySelectorAll('.steer-pad [data-steer]').forEach(button => {
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    initAudio();
    button.classList.add('pressed');
    turn(Number(button.dataset.steer));
  });
  const release = () => button.classList.remove('pressed');
  button.addEventListener('pointerup', release);
  button.addEventListener('pointercancel', release);
  button.addEventListener('pointerleave', release);
  button.addEventListener('contextmenu', event => event.preventDefault());
});

pauseButton.addEventListener('click', () => {
  initAudio();
  game.status === 'playing' ? pause() : play();
});

soundButton?.addEventListener('click', () => {
  initAudio();
  const enabled = !isSoundEnabled();
  setSoundEnabled(enabled);
  soundButton.querySelector('.sound-icon-on')?.classList.toggle('hidden', !enabled);
  soundButton.querySelector('.sound-icon-off')?.classList.toggle('hidden', enabled);
  const text = soundButton.querySelector('.sound-text');
  if (text) text.textContent = enabled ? 'Ses' : 'Sessiz';
});

document.querySelector('#new-game').addEventListener('click', () => {
  newGame();
  document.activeElement?.blur();
});

document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
window.addEventListener('blur', pause);
new ResizeObserver(() => resize()).observe(frameElement);
window.addEventListener('resize', resize);
window.addEventListener('game:fullscreenfit', resize);

const cloudSync = syncGameOnAccountChange('araba', {
  read: () => ({ records }),
  write: incoming => { records = mergeRecords(records, incoming.records); lastShown = -1; showScore(); },
  isValid: incoming => Boolean(incoming?.records && typeof incoming.records === 'object'),
  merge: (local, remote) => ({ records: mergeRecords(local.records, remote.records) }),
  getStats: current => ({ bestScore: current.records.bestScore, bestDistance: current.records.bestDistance }),
  onStatus: message => { saveElement.textContent = message; }
});

function mergeRecords(local, remote) {
  const pick = key => Math.max(Number.isFinite(local?.[key]) ? local[key] : 0, Number.isFinite(remote?.[key]) ? remote[key] : 0);
  return { bestScore: pick('bestScore'), bestDistance: pick('bestDistance'), runs: pick('runs') };
}

loadRecords();
showScore();
try { init3D(); } catch (error) { renderer = null; console.error('3D sahne açılamadı:', error); }
resize();
if (renderer) {
  renderOverlay();
  requestAnimationFrame(frame);
} else {
  statusElement.textContent = '3D sahne açılamadı. Bağlantını ve tarayıcının WebGL desteğini kontrol edip sayfayı yenile.';
}

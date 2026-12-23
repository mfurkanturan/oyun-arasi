// 3D Mini Golf — saf oyun kuralları ve deterministik fizik motoru.
// DOM veya Three.js bağımlılığı içermez; step() dünyayı bir zaman dilimi ilerletir.

export const BALL_RADIUS = 0.22;
export const HOLE_RADIUS = 0.42;
export const FRICTION = 0.982; // gerçekçi çim zemin sürtünmesi
export const RESTITUTION = 0.78; // duvar sekme katsayısı

export const HOLES = [
  // 1. Delik: Düz Isınma Pisti (Par 2)
  {
    name: 'Başlangıç Çimi',
    par: 2,
    tee: { x: 0, z: 2 },
    hole: { x: 0, z: 16 },
    bounds: { minX: -2.8, maxX: 2.8, minZ: 0, maxZ: 18 },
    obstacles: []
  },
  // 2. Delik: Sol Köşeli Dönemeç (Par 3)
  {
    name: 'Köşeli Viraj',
    par: 3,
    tee: { x: 0, z: 2 },
    hole: { x: -3.5, z: 14 },
    bounds: { minX: -5.5, maxX: 2.8, minZ: 0, maxZ: 16 },
    obstacles: [
      { x: -1.2, z: 8, w: 2.8, d: 1.2 }
    ]
  },
  // 3. Delik: Çift Engel Koridoru (Par 3)
  {
    name: 'İkiz Sütunlar',
    par: 3,
    tee: { x: 0, z: 2 },
    hole: { x: 0, z: 18 },
    bounds: { minX: -3.5, maxX: 3.5, minZ: 0, maxZ: 20 },
    obstacles: [
      { x: -1.4, z: 9, w: 1.2, d: 1.2 },
      { x: 1.4, z: 12, w: 1.2, d: 1.2 }
    ]
  },
  // 4. Delik: Merkez Ada (Par 4)
  {
    name: 'Labirent Tepesi',
    par: 4,
    tee: { x: 0, z: 2 },
    hole: { x: 2.5, z: 17 },
    bounds: { minX: -3.8, maxX: 3.8, minZ: 0, maxZ: 19 },
    obstacles: [
      { x: 0, z: 9, w: 4.2, d: 1.0 },
      { x: -1.5, z: 14, w: 2.5, d: 1.0 }
    ]
  },
  // 5. Delik: Şampiyonluk Deliği (Par 4)
  {
    name: 'Son Vuruş Arenası',
    par: 4,
    tee: { x: 0, z: 2 },
    hole: { x: 0, z: 22 },
    bounds: { minX: -4.0, maxX: 4.0, minZ: 0, maxZ: 24 },
    obstacles: [
      { x: -2.0, z: 8, w: 1.5, d: 1.5 },
      { x: 2.0, z: 13, w: 1.5, d: 1.5 },
      { x: 0, z: 17, w: 3.0, d: 1.0 }
    ]
  }
];

export function createGame() {
  const currentHole = HOLES[0];
  return {
    status: 'ready', // 'ready' | 'aiming' | 'rolling' | 'holed' | 'over'
    holeIndex: 0,
    currentHole,
    strokes: 0,
    totalStrokes: 0,
    totalPar: 0,
    score: 0, // toplam vuruşların par farkı (örn: -2 harika, +3 zayıf)
    ball: {
      x: currentHole.tee.x,
      y: BALL_RADIUS,
      z: currentHole.tee.z,
      vx: 0,
      vz: 0,
      rollAngle: 0,
      isRolling: false
    },
    aim: {
      angle: Math.PI / 2, // ileri bakıyor
      power: 0
    }
  };
}

export const MAX_POWER = 22;

// Sapan: parmağın ekranda gittiği yönün tersine vurulur. dx sağa, dy aşağıya doğru çekilen piksel.
// Kamera +Z'ye baktığı için ekranın sağı −X, yukarısı +Z'dir.
export function aimFromDrag(dx, dy) {
  return { angle: Math.atan2(dy, dx), power: Math.min(MAX_POWER, Math.hypot(dx, dy) * 0.15) };
}

// Klavye nişanı: direction +1 ekranda sağa döndürür.
export function turnAim(angle, direction) {
  return angle + direction * 0.05;
}

export function start(game) {
  if (game.status === 'ready') {
    return { ...game, status: 'aiming' };
  }
  return game;
}

export function pause(game) {
  if (game.status === 'aiming' || game.status === 'rolling' || game.status === 'holed') {
    return { ...game, status: 'paused', pausedFrom: game.status };
  }
  if (game.status === 'paused') {
    return { ...game, status: game.pausedFrom || 'aiming', pausedFrom: null };
  }
  return game;
}

export function shoot(game, angle, power) {
  if (game.status !== 'aiming') return game;
  const clampedPower = Math.max(1.5, Math.min(22, power));
  const vx = Math.cos(angle) * clampedPower;
  const vz = Math.sin(angle) * clampedPower;

  return {
    ...game,
    status: 'rolling',
    strokes: game.strokes + 1,
    ball: {
      ...game.ball,
      vx,
      vz,
      isRolling: true
    }
  };
}

export function nextHole(game) {
  const nextIdx = game.holeIndex + 1;
  const totalStrokes = game.totalStrokes + game.strokes;
  const totalPar = game.totalPar + game.currentHole.par;

  if (nextIdx >= HOLES.length) {
    return {
      ...game,
      status: 'over',
      strokes: 0,
      totalStrokes,
      totalPar,
      score: totalStrokes
    };
  }

  const nextHoleConfig = HOLES[nextIdx];
  return {
    ...game,
    status: 'aiming',
    holeIndex: nextIdx,
    currentHole: nextHoleConfig,
    strokes: 0,
    totalStrokes,
    totalPar,
    ball: {
      x: nextHoleConfig.tee.x,
      y: BALL_RADIUS,
      z: nextHoleConfig.tee.z,
      vx: 0,
      vz: 0,
      rollAngle: 0,
      isRolling: false
    }
  };
}

export function step(game, dt) {
  if (game.status !== 'rolling') return game;

  let ball = { ...game.ball };
  const currentHole = game.currentHole;

  // Hareketi uygula
  ball.x += ball.vx * dt;
  ball.z += ball.vz * dt;

  const currentSpeed = Math.hypot(ball.vx, ball.vz);
  ball.rollAngle += (currentSpeed / BALL_RADIUS) * dt;

  // Sürtünme ile yavaşlama
  const frictionFactor = Math.pow(FRICTION, dt * 60);
  ball.vx *= frictionFactor;
  ball.vz *= frictionFactor;

  // 1. Sınır Duvarlarından Sekme
  const b = currentHole.bounds;
  if (ball.x - BALL_RADIUS < b.minX) {
    ball.x = b.minX + BALL_RADIUS;
    ball.vx = -ball.vx * RESTITUTION;
  } else if (ball.x + BALL_RADIUS > b.maxX) {
    ball.x = b.maxX - BALL_RADIUS;
    ball.vx = -ball.vx * RESTITUTION;
  }

  if (ball.z - BALL_RADIUS < b.minZ) {
    ball.z = b.minZ + BALL_RADIUS;
    ball.vz = -ball.vz * RESTITUTION;
  } else if (ball.z + BALL_RADIUS > b.maxZ) {
    ball.z = b.maxZ - BALL_RADIUS;
    ball.vz = -ball.vz * RESTITUTION;
  }

  // 2. Engel Kutularından Sekme (AABB - Çember Çarpışması)
  for (const obs of currentHole.obstacles) {
    const minX = obs.x - obs.w / 2;
    const maxX = obs.x + obs.w / 2;
    const minZ = obs.z - obs.d / 2;
    const maxZ = obs.z + obs.d / 2;

    const closestX = Math.max(minX, Math.min(maxX, ball.x));
    const closestZ = Math.max(minZ, Math.min(maxZ, ball.z));

    const dx = ball.x - closestX;
    const dz = ball.z - closestZ;
    const dist = Math.hypot(dx, dz);

    if (dist < BALL_RADIUS) {
      if (Math.abs(dx) > Math.abs(dz)) {
        ball.vx = -ball.vx * RESTITUTION;
        ball.x = closestX + Math.sign(dx || 1) * BALL_RADIUS;
      } else {
        ball.vz = -ball.vz * RESTITUTION;
        ball.z = closestZ + Math.sign(dz || 1) * BALL_RADIUS;
      }
    }
  }

  // 3. Deliğe Düşme Kontrolü
  const distToHole = Math.hypot(ball.x - currentHole.hole.x, ball.z - currentHole.hole.z);
  if (distToHole < HOLE_RADIUS && currentSpeed < 7.5) {
    // Delikte!
    return {
      ...game,
      status: 'holed',
      ball: {
        ...ball,
        x: currentHole.hole.x,
        z: currentHole.hole.z,
        vx: 0,
        vz: 0,
        isRolling: false
      }
    };
  }

  // 4. Durma Kontrolü
  if (currentSpeed < 0.12) {
    ball.vx = 0;
    ball.vz = 0;
    ball.isRolling = false;
    return {
      ...game,
      status: 'aiming',
      ball
    };
  }

  return {
    ...game,
    ball
  };
}

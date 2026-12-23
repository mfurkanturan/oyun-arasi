// 3D Blok Kırıcı — saf oyun kuralları ve deterministik mantık motoru.
// DOM veya Three.js bağımlılığı içermez; step() dünyayı bir zaman dilimi ilerletir.

export const TUNNEL = { minX: -4.2, maxX: 4.2, minY: -3.0, maxY: 3.0, minZ: 0, maxZ: 30 };
export const PADDLE_Z = 1.2;
export const BALL_RADIUS = 0.22;
export const BASE_BALL_SPEED = 18;

// carry: önceki bölümden taşınan puan ve can.
export function createGame(level = 1, carry = {}) {
  const blocks = [];
  let nextId = 1;

  // 3D Blok Grid Dizilimi (Z: 18 - 25 derinlikte)
  const rows = 4;
  const cols = 6;
  const blockW = 1.25;
  const blockH = 0.55;
  const blockD = 0.55;
  const startX = -((cols - 1) * 1.35) / 2;
  const startY = 1.2;

  const colors = [0xff4757, 0xffa502, 0x2ed573, 0x1e90ff];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isDurable = (r === 0 && level > 1);
      const hasPowerup = (r === 2 && (c === 1 || c === 4));
      blocks.push({
        id: nextId++,
        x: startX + c * 1.35,
        y: startY - r * 0.75,
        z: 22 + (r % 2) * 1.5,
        w: blockW,
        h: blockH,
        d: blockD,
        hp: isDurable ? 2 : 1,
        maxHp: isDurable ? 2 : 1,
        color: colors[r % colors.length],
        points: (rows - r) * 20,
        powerup: hasPowerup ? (c === 1 ? 'multiball' : 'wide') : null
      });
    }
  }

  return {
    status: 'ready', // 'ready' | 'running' | 'paused' | 'over' | 'won'
    level,
    score: carry.score ?? 0,
    lives: carry.lives ?? 3,
    maxLives: 3,
    paddle: {
      x: 0,
      y: -1.8,
      targetX: 0,
      targetY: -1.8,
      w: 2.2,
      h: 0.45,
      d: 0.35,
      wideTimer: 0
    },
    balls: [
      {
        id: nextId++,
        x: 0,
        y: -1.3,
        z: PADDLE_Z + 0.4,
        vx: 0,
        vy: 0,
        vz: 0,
        isAttached: true
      }
    ],
    blocks,
    powerups: [], // { id, x, y, z, type }
    particles: [], // { id, x, y, z, color, progress }
    nextId
  };
}

// Bölüm geçişi: puan ve kalan can korunur.
export function nextLevel(game) {
  return createGame(game.level + 1, { score: game.score, lives: game.lives });
}

export function steerPaddle(game, targetX, targetY) {
  if (game.status === 'over' || game.status === 'won') return game;
  const halfW = game.paddle.w / 2;
  const clampedX = Math.max(TUNNEL.minX + halfW, Math.min(TUNNEL.maxX - halfW, targetX));
  const clampedY = Math.max(TUNNEL.minY + 0.3, Math.min(TUNNEL.maxY - 0.3, targetY));

  let balls = [...game.balls];
  // Başlangıçta top rakete yapışıktır
  balls = balls.map(b => b.isAttached ? { ...b, x: clampedX, y: clampedY + 0.45 } : b);

  return {
    ...game,
    paddle: {
      ...game.paddle,
      targetX: clampedX,
      targetY: clampedY,
      x: clampedX,
      y: clampedY
    },
    balls
  };
}

export function launchBall(game, random = Math.random) {
  if (game.status !== 'ready' && game.status !== 'running') return game;

  let launched = false;
  const balls = game.balls.map(b => {
    if (b.isAttached) {
      launched = true;
      return {
        ...b,
        isAttached: false,
        vx: (random() - 0.5) * 4,
        vy: 3,
        vz: BASE_BALL_SPEED
      };
    }
    return b;
  });

  return {
    ...game,
    status: 'running',
    balls
  };
}

export function pause(game) {
  if (game.status === 'running') return { ...game, status: 'paused' };
  if (game.status === 'paused') return { ...game, status: 'running' };
  return game;
}

export function step(game, dt) {
  if (game.status !== 'running') return game;

  let current = { ...game };
  let nextId = current.nextId;
  let scoreGained = 0;

  // Geniş raket süresi
  let paddleW = 2.2;
  let wideTimer = Math.max(0, current.paddle.wideTimer - dt);
  if (wideTimer > 0) {
    paddleW = 3.2;
  }
  const paddle = { ...current.paddle, w: paddleW, wideTimer };

  // 1. Top Hareketi ve Çarpışmalar
  let activeBalls = [];
  let remainingBlocks = current.blocks.map(block => ({ ...block }));
  let powerups = [...current.powerups];
  let particles = current.particles
    .map(p => ({ ...p, progress: p.progress + dt * 2 }))
    .filter(p => p.progress < 1);

  for (let ball of current.balls) {
    if (ball.isAttached) {
      activeBalls.push({ ...ball, x: paddle.x, y: paddle.y + 0.45 });
      continue;
    }

    let bx = ball.x + ball.vx * dt;
    let by = ball.y + ball.vy * dt;
    let bz = ball.z + ball.vz * dt;
    let bvx = ball.vx;
    let bvy = ball.vy;
    let bvz = ball.vz;

    // Tünel Duvarlarından Sekme (Sol, Sağ, Tavan, Taban)
    if (bx - BALL_RADIUS < TUNNEL.minX) {
      bx = TUNNEL.minX + BALL_RADIUS;
      bvx = -bvx;
    } else if (bx + BALL_RADIUS > TUNNEL.maxX) {
      bx = TUNNEL.maxX - BALL_RADIUS;
      bvx = -bvx;
    }

    if (by - BALL_RADIUS < TUNNEL.minY) {
      by = TUNNEL.minY + BALL_RADIUS;
      bvy = -bvy;
    } else if (by + BALL_RADIUS > TUNNEL.maxY) {
      by = TUNNEL.maxY - BALL_RADIUS;
      bvy = -bvy;
    }

    // Tünel Arka Duvarı (Z = maxZ)
    if (bz + BALL_RADIUS > TUNNEL.maxZ) {
      bz = TUNNEL.maxZ - BALL_RADIUS;
      bvz = -bvz;
    }

    // Oyuncu Raketinden Sekme (Z = PADDLE_Z)
    if (bz - BALL_RADIUS <= PADDLE_Z && ball.z >= PADDLE_Z - 0.4 && bvz < 0) {
      const halfW = paddle.w / 2;
      const inPaddleX = bx >= (paddle.x - halfW - 0.2) && bx <= (paddle.x + halfW + 0.2);
      const inPaddleY = by >= (paddle.y - 0.5) && by <= (paddle.y + 0.5);

      if (inPaddleX && inPaddleY) {
        bz = PADDLE_Z + BALL_RADIUS;
        bvz = Math.abs(bvz);

        // Vuruş yerine göre falsolu yön
        const offsetX = (bx - paddle.x) / halfW; // -1 to 1
        bvx = offsetX * 9.5;
        bvy = (by - paddle.y) * 4;
      }
    }

    // Bloklarla Çarpışma
    for (let bi = 0; bi < remainingBlocks.length; bi++) {
      const block = remainingBlocks[bi];
      const minX = block.x - block.w / 2;
      const maxX = block.x + block.w / 2;
      const minY = block.y - block.h / 2;
      const maxY = block.y + block.h / 2;
      const minZ = block.z - block.d / 2;
      const maxZ = block.z + block.d / 2;

      const inX = bx >= minX - BALL_RADIUS && bx <= maxX + BALL_RADIUS;
      const inY = by >= minY - BALL_RADIUS && by <= maxY + BALL_RADIUS;
      const inZ = bz >= minZ - BALL_RADIUS && bz <= maxZ + BALL_RADIUS;

      if (inX && inY && inZ) {
        // Çarpışma yönünü ters çevir
        bvz = -bvz;
        block.hp -= 1;

        if (block.hp <= 0) {
          scoreGained += block.points;
          // Güçlendirme düşür
          if (block.powerup) {
            powerups.push({
              id: nextId++,
              x: block.x,
              y: block.y,
              z: block.z,
              type: block.powerup
            });
          }
          // Parçacık efekti
          particles.push({
            id: nextId++,
            x: block.x,
            y: block.y,
            z: block.z,
            color: block.color,
            progress: 0
          });
          remainingBlocks.splice(bi, 1);
        }
        break;
      }
    }

    // Raketin arkasına kaçan top
    if (bz < 0) {
      // Top kayboldu
      continue;
    }

    activeBalls.push({
      ...ball,
      x: bx,
      y: by,
      z: bz,
      vx: bvx,
      vy: bvy,
      vz: bvz
    });
  }

  // 2. Güçlendirmeleri İlerlet ve Yakala
  let newPowerups = [];
  for (const pw of powerups) {
    const pz = pw.z - 7 * dt;
    // Rakete temas
    if (Math.abs(pz - PADDLE_Z) < 0.6) {
      const inX = Math.abs(pw.x - paddle.x) < (paddle.w / 2 + 0.3);
      const inY = Math.abs(pw.y - paddle.y) < 0.6;
      if (inX && inY) {
        if (pw.type === 'multiball') {
          // Yeni 2 top ekle
          if (activeBalls.length > 0) {
            const b = activeBalls[0];
            activeBalls.push(
              { id: nextId++, x: b.x, y: b.y, z: b.z, vx: -5, vy: 2, vz: b.vz, isAttached: false },
              { id: nextId++, x: b.x, y: b.y, z: b.z, vx: 5, vy: -2, vz: b.vz, isAttached: false }
            );
          }
        } else if (pw.type === 'wide') {
          paddle.wideTimer = 12;
        }
        continue;
      }
    }
    if (pz > 0) {
      newPowerups.push({ ...pw, z: pz });
    }
  }

  // 3. Can Kaybı ve Oyun Bitişi Kontrolü
  let lives = current.lives;
  let status = 'running';

  if (activeBalls.length === 0) {
    lives -= 1;
    if (lives <= 0) {
      status = 'over';
    } else {
      // Yeni topu rakete bağla
      activeBalls.push({
        id: nextId++,
        x: paddle.x,
        y: paddle.y + 0.45,
        z: PADDLE_Z + 0.4,
        vx: 0,
        vy: 0,
        vz: 0,
        isAttached: true
      });
    }
  } else if (remainingBlocks.length === 0) {
    status = 'won';
  }

  return {
    ...current,
    status,
    score: current.score + scoreGained,
    lives,
    paddle,
    balls: activeBalls,
    blocks: remainingBlocks,
    powerups: newPowerups,
    particles,
    nextId
  };
}

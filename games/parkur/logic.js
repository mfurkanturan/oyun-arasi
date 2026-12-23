// Parkur time-trial simulation. Coordinates: +Z is forward; the camera looks along +Z, so screen right is −X.
export const COURSE_LENGTH = 720;
export const PLAYER_SPEED = 13;
export const JUMP_SPEED = 10.5;
export const GRAVITY = 25;
export const LANES = [-2.5, 0, 2.5];

export const COURSE = [
  { z: 72, lane: 1, type: 'jump', label: 'Kısa atlayış' },
  { z: 116, lane: 2, type: 'slide', label: 'Alçak kiriş' },
  { z: 164, lane: 0, type: 'gap', label: 'Çatı aralığı' },
  { z: 212, lane: 1, type: 'jump', label: 'Bariyer' },
  { z: 254, lane: 2, type: 'slide', label: 'Servis tüneli' },
  { z: 302, lane: 0, type: 'gap', label: 'Geniş çatı aralığı' },
  { z: 350, lane: 1, type: 'jump', label: 'Yüksek bariyer' },
  { z: 394, lane: 2, type: 'slide', label: 'Alçak kiriş' },
  { z: 440, lane: 0, type: 'gap', label: 'Çatı aralığı' },
  { z: 488, lane: 1, type: 'jump', label: 'Bariyer' },
  { z: 532, lane: 2, type: 'slide', label: 'Servis tüneli' },
  { z: 578, lane: 0, type: 'gap', label: 'Son atlayış' },
  { z: 628, lane: 1, type: 'jump', label: 'Final bariyeri' }
];

export function createGame() {
  return { status: 'ready', distance: 0, score: 0, time: 0, lane: 1, x: 0, y: 0, vy: 0,
    jumping: false, sliding: 0, crashes: 0, checkpoint: 0, coins: 0, coinIds: [], message: 'Koşuya hazır', messageTime: 0,
    collected: [], bestTime: null };
}

export function start(game) { return game.status === 'running' ? game : { ...game, status: 'running', message: 'Hedef: çatıların sonuna ulaş', messageTime: 3 }; }
export function pause(game) { return game.status === 'running' ? { ...game, status: 'paused' } : game.status === 'paused' ? { ...game, status: 'running' } : game; }
export function steer(game, direction) {
  if (game.status !== 'running') return game;
  const lane = Math.max(0, Math.min(2, game.lane + Math.sign(direction)));
  return lane === game.lane ? game : { ...game, lane };
}
export function jump(game) {
  if (game.status !== 'running' || game.jumping || game.sliding > 0) return game;
  return { ...game, jumping: true, vy: JUMP_SPEED };
}
export function slide(game) {
  if (game.status !== 'running' || game.jumping) return game;
  return { ...game, sliding: 0.78 };
}

function checkpointFor(distance) { return Math.floor(distance / 180) * 180; }
export function step(game, dt, input = {}) {
  if (game.status !== 'running') return game;
  const safeDt = Math.min(Math.max(dt, 0), 0.05);
  let next = { ...game };
  if (input.steer) next = steer(next, input.steer);
  if (input.jump) next = jump(next);
  if (input.slide) next = slide(next);
  const targetX = LANES[next.lane];
  const dx = targetX - next.x;
  const x = next.x + Math.sign(dx) * Math.min(Math.abs(dx), 11 * safeDt);
  let y = next.y, vy = next.vy, jumping = next.jumping;
  if (jumping || y > 0) {
    vy -= GRAVITY * safeDt; y += vy * safeDt;
    if (y <= 0) { y = 0; vy = 0; jumping = false; }
  }
  const sliding = Math.max(0, next.sliding - safeDt);
  const distance = Math.min(COURSE_LENGTH, next.distance + PLAYER_SPEED * safeDt);
  const time = next.time + safeDt;
  const collected = [...next.collected];
  const coinIds = [...next.coinIds];
  let coins = next.coins;
  for (let z = 22, id = 0; z < COURSE_LENGTH; z += 17, id++) {
    if (coinIds.includes(id) || Math.abs(distance - z) > .8) continue;
    if (Math.abs(x - LANES[Math.floor((z / 17) % 3)]) < 1.25 && y < 1.8) { coinIds.push(id); coins++; }
  }
  const errors = [];
  for (let i = 0; i < COURSE.length; i++) {
    if (collected.includes(i)) continue;
    const hazard = COURSE[i];
    if (hazard.z < next.distance - .34 || hazard.z > distance + .34) continue;
    if (Math.abs(x - LANES[hazard.lane]) > 1.12) continue;
    const cleared = hazard.type === 'jump' ? y > 0.72 : hazard.type === 'slide' ? sliding > 0 : y > 1.6;
    if (cleared) collected.push(i);
    else errors.push(hazard);
  }
  let crashes = next.crashes;
  let message = next.message;
  let messageTime = Math.max(0, next.messageTime - safeDt);
  if (errors.length) {
    crashes++;
    const cp = checkpointFor(distance);
    // Recover nearby with a short time penalty; repeat misses have increasing cost.
    const penalty = 1.7 + Math.min(2.5, crashes * 0.28);
    message = `Dengeyi toparla · +${penalty.toFixed(1)} sn`;
    messageTime = 2.2;
    return { ...next, x, y: 0, vy: 0, jumping: false, sliding: 0,
      distance: Math.max(cp, distance - 13), time: time + penalty, crashes,
      checkpoint: cp, collected, coins, coinIds, message, messageTime, score: Math.max(0, Math.floor(distance * 10 + coins * 100 - crashes * 250)) };
  }
  const checkpoint = checkpointFor(distance);
  if (checkpoint > next.checkpoint) { message = `Kontrol noktası: ${checkpoint} m`; messageTime = 1.8; }
  const status = distance >= COURSE_LENGTH ? 'over' : 'running';
  if (status === 'over') { message = 'Finiş!'; messageTime = 99; }
  return { ...next, status, distance, time, x, y, vy, jumping, sliding, checkpoint,
    collected, coins, coinIds, message, messageTime,
    score: Math.max(0, Math.floor(distance * 10 + coins * 100 - crashes * 250)) };
}

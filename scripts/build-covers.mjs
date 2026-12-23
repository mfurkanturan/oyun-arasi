import sharp from 'sharp';
import path from 'node:path';
import fs from 'node:fs';

// Kullanım: node scripts/build-covers.mjs <kaynak görsellerin klasörü>
const brainDir = process.argv[2];
if (!brainDir) throw new Error('Kaynak klasörü ver: node scripts/build-covers.mjs <klasör>');
const coversDir = path.join(import.meta.dirname, '..', 'assets', 'covers');

async function run() {
  // 1. Parkur
  const parkurJpg = path.join(brainDir, 'parkur_cover_1792342346641.jpg');
  if (fs.existsSync(parkurJpg)) {
    await sharp(parkurJpg)
      .resize(512, 512)
      .webp({ quality: 88 })
      .toFile(path.join(coversDir, 'parkur.webp'));
    console.log('Saved parkur.webp');
  }

  // 2. Uzay
  const uzayJpg = path.join(brainDir, 'uzay_cover_1792342369388.jpg');
  if (fs.existsSync(uzayJpg)) {
    await sharp(uzayJpg)
      .resize(512, 512)
      .webp({ quality: 88 })
      .toFile(path.join(coversDir, 'uzay.webp'));
    console.log('Saved uzay.webp');
  }

  // 3. Denge Topu
  const dengeJpg = path.join(brainDir, 'denge_topu_cover_1792342395076.jpg');
  if (fs.existsSync(dengeJpg)) {
    await sharp(dengeJpg)
      .resize(512, 512)
      .webp({ quality: 88 })
      .toFile(path.join(coversDir, 'denge-topu.webp'));
    console.log('Saved denge-topu.webp');
  }

  // 4. Mini Golf - rich rendered SVG to WebP
  const miniGolfSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <defs>
      <radialGradient id="skyGrad" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stop-color="#48dbfb" />
        <stop offset="100%" stop-color="#0abde3" />
      </radialGradient>
      <linearGradient id="grassGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#2ed573" />
        <stop offset="50%" stop-color="#10ac84" />
        <stop offset="100%" stop-color="#1dd1a1" />
      </linearGradient>
      <radialGradient id="ballShine" cx="35%" cy="30%" r="65%">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="60%" stop-color="#dfe4ea" />
        <stop offset="100%" stop-color="#747d8c" />
      </radialGradient>
      <radialGradient id="holeGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#05101e" />
        <stop offset="70%" stop-color="#1e272e" />
        <stop offset="100%" stop-color="#2f3542" />
      </radialGradient>
      <filter id="softShadow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="12" stdDeviation="16" flood-color="#0b1e17" flood-opacity="0.45" />
      </filter>
      <filter id="ballShadow" x="-30%" y="-30%" width="160%" height="160%">
        <feDropShadow dx="8" dy="24" stdDeviation="14" flood-color="#081d13" flood-opacity="0.6" />
      </filter>
    </defs>

    <!-- Background rounded frame -->
    <rect width="512" height="512" rx="90" fill="url(#skyGrad)" />
    
    <!-- Putting green course hill -->
    <path d="M -40 260 Q 180 180 540 240 L 540 540 L -40 540 Z" fill="url(#grassGrad)" filter="url(#softShadow)" />
    <path d="M -20 340 Q 220 280 530 330 L 530 530 L -20 530 Z" fill="#10ac84" opacity="0.3" />

    <!-- Sand bunker / fairway arc -->
    <path d="M 40 440 C 90 400 210 390 280 440 C 320 470 200 510 90 490 Z" fill="#f7d794" opacity="0.85" />

    <!-- Hole cup -->
    <ellipse cx="370" cy="300" rx="48" ry="22" fill="url(#holeGrad)" />
    <ellipse cx="370" cy="299" rx="40" ry="17" fill="#000000" />

    <!-- Flag Pin -->
    <line x1="370" y1="300" x2="370" y2="120" stroke="#f1f2f6" stroke-width="6" stroke-linecap="round" />
    <path d="M 370 120 L 285 155 L 370 190 Z" fill="#ff4757" />
    <circle cx="370" cy="118" r="8" fill="#ffa502" />

    <!-- Mini Golf Ball in foreground -->
    <ellipse cx="175" cy="395" rx="70" ry="24" fill="#0b291a" opacity="0.45" />
    <circle cx="165" cy="340" r="75" fill="url(#ballShine)" filter="url(#ballShadow)" />
    
    <!-- Golf ball dimples texture -->
    <g fill="#a4b0be" opacity="0.4">
      <circle cx="140" cy="310" r="4.5" />
      <circle cx="165" cy="305" r="5" />
      <circle cx="190" cy="312" r="4.5" />
      <circle cx="125" cy="335" r="5" />
      <circle cx="150" cy="330" r="5.5" />
      <circle cx="175" cy="332" r="5.5" />
      <circle cx="200" cy="340" r="5" />
      <circle cx="135" cy="360" r="5" />
      <circle cx="160" cy="358" r="5.5" />
      <circle cx="185" cy="362" r="5" />
      <circle cx="150" cy="385" r="4.5" />
      <circle cx="175" cy="388" r="4.5" />
    </g>

    <!-- Ball motion swoosh -->
    <path d="M 240 340 Q 300 330 350 310" stroke="#ffffff" stroke-width="6" stroke-dasharray="14 10" stroke-linecap="round" fill="none" opacity="0.8" />
  </svg>
  `;

  await sharp(Buffer.from(miniGolfSvg))
    .resize(512, 512)
    .webp({ quality: 90 })
    .toFile(path.join(coversDir, 'mini-golf.webp'));
  console.log('Saved mini-golf.webp');

  // 5. Blok Kırıcı - Cyberpunk Neon Brick Breaker
  const blokKiriciSvg = `
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#0f0c29" />
        <stop offset="50%" stop-color="#302b63" />
        <stop offset="100%" stop-color="#24243e" />
      </linearGradient>
      <radialGradient id="neonSphere" cx="35%" cy="35%" r="65%">
        <stop offset="0%" stop-color="#ffffff" />
        <stop offset="40%" stop-color="#00f2fe" />
        <stop offset="100%" stop-color="#4facfe" />
      </radialGradient>
      <linearGradient id="paddleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#ff0844" />
        <stop offset="50%" stop-color="#ffb199" />
        <stop offset="100%" stop-color="#ff0844" />
      </linearGradient>
      <filter id="neonGlow" x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="10" result="coloredBlur"/>
        <feMerge>
          <feMergeNode in="coloredBlur"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
      <filter id="blockGlow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#00f2fe" flood-opacity="0.5" />
      </filter>
    </defs>

    <!-- Dark Cybernetic Frame -->
    <rect width="512" height="512" rx="90" fill="url(#bgGrad)" />

    <!-- Neon Gridlines in perspective -->
    <path d="M 60 512 L 180 280 M 160 512 L 220 280 M 352 512 L 292 280 M 452 512 L 332 280" stroke="#7158e2" stroke-width="2" opacity="0.3" />

    <!-- Neon Floating Bricks -->
    <!-- Row 1: Orange/Red -->
    <rect x="56" y="90" width="88" height="38" rx="8" fill="#ff4757" filter="url(#blockGlow)" stroke="#ff6b81" stroke-width="2" />
    <rect x="162" y="90" width="88" height="38" rx="8" fill="#ff6348" filter="url(#blockGlow)" stroke="#ffa502" stroke-width="2" />
    <rect x="268" y="90" width="88" height="38" rx="8" fill="#ff4757" filter="url(#blockGlow)" stroke="#ff6b81" stroke-width="2" />
    <rect x="374" y="90" width="82" height="38" rx="8" fill="#ff6348" filter="url(#blockGlow)" stroke="#ffa502" stroke-width="2" />

    <!-- Row 2: Gold/Yellow -->
    <rect x="56" y="142" width="88" height="38" rx="8" fill="#ffa502" filter="url(#blockGlow)" stroke="#eccc68" stroke-width="2" />
    <rect x="162" y="142" width="88" height="38" rx="8" fill="#2ed573" filter="url(#blockGlow)" stroke="#7bed9f" stroke-width="2" />
    <rect x="268" y="142" width="88" height="38" rx="8" fill="#ffa502" filter="url(#blockGlow)" stroke="#eccc68" stroke-width="2" />
    <rect x="374" y="142" width="82" height="38" rx="8" fill="#2ed573" filter="url(#blockGlow)" stroke="#7bed9f" stroke-width="2" />

    <!-- Row 3: Cyan/Purple (Being hit) -->
    <rect x="56" y="194" width="88" height="38" rx="8" fill="#00d2d3" filter="url(#blockGlow)" stroke="#48dbfb" stroke-width="2" />
    <!-- Shattering brick -->
    <path d="M 162 194 L 205 194 L 195 232 L 162 232 Z" fill="#1dd1a1" filter="url(#blockGlow)" />
    <path d="M 210 196 L 250 200 L 246 228 L 200 230 Z" fill="#10ac84" filter="url(#blockGlow)" transform="rotate(8 225 212)" />
    
    <rect x="268" y="194" width="88" height="38" rx="8" fill="#9b59b6" filter="url(#blockGlow)" stroke="#be2edd" stroke-width="2" />
    <rect x="374" y="194" width="82" height="38" rx="8" fill="#00d2d3" filter="url(#blockGlow)" stroke="#48dbfb" stroke-width="2" />

    <!-- Impact Sparks -->
    <polygon points="215,225 220,205 228,222 245,215 230,230 242,245 224,236 218,252 212,235 195,238" fill="#ffffff" filter="url(#neonGlow)" />

    <!-- Glowing Energy Ball with Light Trail -->
    <line x1="256" y1="410" x2="225" y2="235" stroke="#00f2fe" stroke-width="8" stroke-linecap="round" opacity="0.6" filter="url(#neonGlow)" stroke-dasharray="16 12" />
    <circle cx="225" cy="235" r="28" fill="url(#neonSphere)" filter="url(#neonGlow)" />

    <!-- Arcade Paddle at the bottom -->
    <rect x="156" y="440" width="200" height="26" rx="13" fill="url(#paddleGrad)" filter="url(#neonGlow)" stroke="#ffffff" stroke-width="3" />
    <rect x="196" y="446" width="120" height="14" rx="7" fill="#ffffff" opacity="0.7" />
  </svg>
  `;

  await sharp(Buffer.from(blokKiriciSvg))
    .resize(512, 512)
    .webp({ quality: 90 })
    .toFile(path.join(coversDir, 'blok-kirici.webp'));
  console.log('Saved blok-kirici.webp');
}

run().catch(console.error);

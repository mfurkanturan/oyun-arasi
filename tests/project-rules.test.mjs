// CLAUDE.md'deki proje kurallarının otomatik denetimi. Test adındaki numara kural numarasıdır.
// Bağımlılık gerektirmez; yayından önce CI'da da çalışır.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ROOT, siteFiles } from '../scripts/asset-refs.mjs';
import { auditAccessibility } from '../scripts/audit-a11y.mjs';
import { relative, sep } from 'node:path';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const has = path => existsSync(new URL(`../${path}`, import.meta.url));
const games = readdirSync(new URL('../games/', import.meta.url), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
const files = siteFiles().map(path => relative(ROOT, path).split(sep).join('/')).filter(path => !path.startsWith('tools/'));
const scripts = files.filter(path => path.endsWith('.js') && !path.endsWith('.min.js'));
const pages = files.filter(path => path.endsWith('.html'));
const failing = (list, check) => list.filter(item => !check(item));

test('1: her oyunda beş temel dosya var', () => {
  const missing = games.flatMap(game => ['index.html', 'script.js', 'styles.css', 'logic.js', 'logic.test.mjs'].map(name => `games/${game}/${name}`)).filter(path => !has(path));
  assert.deepEqual(missing, []);
});

test('2: oyun mantığı tarayıcıya dokunmuyor', () => {
  assert.deepEqual(failing(games, game => !/\b(document|window|localStorage|setTimeout|setInterval|requestAnimationFrame)\s*[.(]/.test(read(`games/${game}/logic.js`))), []);
});

test('3: oyunlar birbirinin dosyasını içe aktarmıyor', () => {
  assert.deepEqual(failing(scripts.filter(path => path.startsWith('games/')), path => !/from\s+['"]\.\.\/[\w-]+\//.test(read(path))), []);
});

test('5: oyun mantığında rastgelelik yalnızca parametre varsayılanı olarak geçiyor', () => {
  const defaults = /=\s*Math\.random\b(?!\()|seed = Math\.floor\(Math\.random\(\) \* 4294967296\)/g;
  assert.deepEqual(failing(games, game => !read(`games/${game}/logic.js`).replace(defaults, '').includes('Math.random')), []);
});

test('6: hazır kütüphaneler yalnızca assets/vendor içinde', () => {
  assert.deepEqual(files.filter(path => path.endsWith('.min.js') && !path.startsWith('assets/vendor/')), []);
});

test('7: yalnızca izin verilen dış adreslerden betik yükleniyor', () => {
  const allowed = new Set(['www.gstatic.com', 'pagead2.googlesyndication.com', 'fundingchoicesmessages.google.com']);
  const hosts = [
    ...pages.flatMap(path => [...read(path).matchAll(/<script\b[^>]*\bsrc=["']https?:\/\/([^/"']+)/g)].map(match => `${path}: ${match[1]}`)),
    ...scripts.flatMap(path => [...read(path).matchAll(/(?:from\s+|import\()\s*['"]https?:\/\/([^/"']+)/g)].map(match => `${path}: ${match[1]}`))
  ];
  assert.deepEqual(hosts.filter(entry => !allowed.has(entry.split(': ')[1])), []);
});

test('11: az hareket tercihi bütün oyun panellerinde geçerli', () => {
  assert.match(read('play-page.css'), /prefers-reduced-motion: reduce\) \{\s*\.play-panel, \.play-panel \*/);
  assert.deepEqual(failing(games, game => read(`games/${game}/index.html`).includes('play-page.css')), []);
});

test('12: sayfa genelindeki klavye kısayolları yazı alanlarını koruyor', () => {
  const global = scripts.filter(path => path.startsWith('games/') && /(window|document)\.addEventListener\('keydown'/.test(read(path)));
  assert.ok(global.length > 10);
  assert.deepEqual(failing(global, path => /isTyping\(|typing\(|'INPUT'|input, textarea|select, input/.test(read(path))), []);
});

test('13: oyuncuya görünen metinlerde bilinen İngilizce kalıntı yok', () => {
  const texts = files.filter(path => path.startsWith('games/') && /\.(html|js)$/.test(path) && !path.endsWith('.min.js'));
  assert.deepEqual(failing(texts, path => !/Hole in One|Game Over|`Checkpoint |'BOOST|New Game|>Loading/.test(read(path))), []);
});

test('15: tuşu basılı tutulan oyunlar odak kaybında tuşları bırakıyor', () => {
  const held = games.filter(game => /addEventListener\('keyup'/.test(read(`games/${game}/script.js`)));
  assert.ok(held.length >= 5);
  assert.deepEqual(failing(held, game => /addEventListener\('blur'/.test(read(`games/${game}/script.js`))), []);
});

test('18: katalog ve ana sayfa başka oyunların markasını kullanmıyor', () => {
  const brands = /wordle|connect four|subway|temple|star fox|arkanoid|breakout|\bslope\b|candy crush|(search[:=] ?['"][^'"]*)tetris/i;
  assert.deepEqual(failing(['catalog.js', 'index.html', 'README.md', 'docs/GELISTIRICI-REHBERI.md'], path => !brands.test(read(path))), []);
});

test('26: kullanılan dış servisler gizlilik sayfasında yazıyor', () => {
  const policy = read('gizlilik/index.html');
  const services = { 'Firebase Authentication': 'firebase-auth.js', 'Cloud Firestore': 'firebase-firestore.js', reCAPTCHA: 'ReCaptchaEnterpriseProvider', 'Google Fonts': 'fonts.googleapis.com', AdSense: 'adsbygoogle' };
  const source = [...scripts, 'styles.css', 'game-shell.css'].map(read).join('\n');
  assert.deepEqual(Object.entries(services).filter(([name, mark]) => source.includes(mark) && !policy.includes(name)).map(([name]) => name), []);
});

test('34: betiklerde kişisel bilgisayar yolu yok', () => {
  const tools = readdirSync(new URL('../scripts/', import.meta.url)).map(name => `scripts/${name}`);
  assert.deepEqual(failing([...scripts, ...tools], path => !/[A-Za-z]:[\\/]+Users[\\/]/.test(read(path))), []);
});

test('15: Araba molaya geçince bütün girdileri ve motor sesini bırakıyor', () => {
  const pause = read('games/araba/script.js').match(/function pause\(\) \{[\s\S]*?\n\}/)[0];
  assert.ok(pause.indexOf('releaseInputs()') < pause.indexOf("game.status !== 'playing'"), 'tuşlar oyun durmuş olsa da bırakılmalı');
  assert.match(pause, /updateAudioFrame\(0, 0, false, false, false\)/);
});

test('15: Denge Topu durunca, bitince ve sekme gizlenince yuvarlanma sesi susuyor', () => {
  const script = read('games/denge-topu/script.js');
  assert.match(script.match(/function updateButtons\(\) \{[\s\S]*?\n\}/)[0], /status !== 'running'\) \{[^}]*updateRolling\(0, false\)/);
  assert.match(script.match(/'visibilitychange'[\s\S]*?\n\}\);/)[0], /updateButtons\(\)/);
});

test('15: mola tuşu basılı kalınca oyun açılıp kapanmıyor', () => {
  const pausing = games.map(game => `games/${game}/script.js`).filter(path => /code === 'KeyP'/.test(read(path)));
  assert.ok(pausing.length >= 5);
  assert.deepEqual(failing(pausing, path => /repeat/.test(read(path).match(/code === 'KeyP'[\s\S]{0,160}/)[0])), []);
});

test('12: 3B oyunlarda kart açıkken Boşluk karttaki düğmeye kalıyor', () => {
  const shaped = ['uzay', 'denge-topu', 'blok-kirici', 'mini-golf', 'parkur'];
  assert.deepEqual(failing(shaped, game => /stage\.visible/.test(read(`games/${game}/script.js`).match(/'keydown'[\s\S]*?\n\}\);/)[0])), []);
});

test('16: 3B oyunlar sürekli üretilen parçalarda geometri ve malzemeyi paylaşıyor', () => {
  for (const game of ['uzay', 'denge-topu', 'blok-kirici']) {
    const makers = read(`games/${game}/script.js`).match(/function (getOrCreate\w+|buildBlocks3D)\([\s\S]*?\n\}/g);
    assert.ok(makers.length >= 2, game);
    const own = makers.flatMap(body => body.split('\n').filter(line => /new THREE\.\w+(Geometry|Material)\(/.test(line) && !line.includes('share(')));
    assert.deepEqual(own, [], `${game}: her parça kendi kopyasını üretiyor`);
  }
});

test('16: yumuşatma kare süresiyle doğrudan çarpılmıyor', () => {
  assert.deepEqual(failing(scripts.filter(path => path.startsWith('games/') && !path.endsWith('/logic.js')), path => !/Math\.min\(1, ?(elapsed|dt|delta) ?\*/.test(read(path))), []);
});

test('16: yeni 3B oyunlar sabit adımla ilerliyor', () => {
  const physics = games.filter(game => read(`games/${game}/index.html`).includes('vendor/three.min.js') && game !== 'araba');
  assert.ok(physics.length >= 5);
  assert.deepEqual(failing(physics, game => read(`games/${game}/script.js`).includes('createFixedStep(')), []);
  assert.deepEqual(failing(physics, game => /3D (sahne|oyun).*açılamadı/.test(read(`games/${game}/script.js`))), [], 'WebGL açılmazsa oyuncuya mesaj');
});

test('19: Firebase kitaplığına yalnızca bilinen dosyalar erişiyor', () => {
  const allowed = new Set(['firebase-client.js', 'games/harfane/firebase.js', 'games/dort-tas/rooms.js']);
  assert.deepEqual(scripts.filter(path => read(path).includes('gstatic.com/firebasejs') && !allowed.has(path)), []);
});

test('19: her bulut eşitleme çağrısı read, write ve isValid veriyor', () => {
  const callers = scripts.filter(path => path !== 'cloud-sync.js' && path !== 'firebase-client.js' && read(path).includes('syncGameOnAccountChange('));
  assert.ok(callers.length > 10);
  const broken = callers.filter(path => {
    const call = read(path).split('syncGameOnAccountChange(').at(-1).slice(0, 2500);
    return !['read', 'write', 'isValid'].every(name => new RegExp(`\\b${name}\\s*[:(,]`).test(call));
  });
  assert.deepEqual(broken, []);
});

test('20: cihaz kaydı anahtarları oyuna özel ve okuma korumalı', () => {
  const keys = scripts.flatMap(path => [...read(path).matchAll(/\b\w*KEY\s*=\s*'([^']+)'/g)].map(match => `${path}: ${match[1]}`));
  assert.ok(keys.length > 15);
  assert.deepEqual(keys.filter(entry => !/: (oyunarasi|harfane)-/.test(entry)), []);
  const unguarded = scripts.flatMap(path => read(path).split('\n').map((line, index, lines) => ({ path, index, text: lines.slice(Math.max(0, index - 6), index + 1).join('\n'), line })))
    .filter(item => /JSON\.parse\(localStorage/.test(item.line) && !item.text.includes('try'));
  assert.deepEqual(unguarded.map(item => `${item.path}:${item.index + 1}`), []);
});

test('22: kullanıcı bilgisi HTML içine kaçışsız basılmıyor', () => {
  const htmlLines = scripts.flatMap(path => read(path).split('\n').filter(line => /innerHTML|insertAdjacentHTML/.test(line)).map(line => ({ path, line })));
  assert.ok(htmlLines.some(({ line }) => line.includes('escapeHtml(user.displayName)')));
  const unsafe = htmlLines.flatMap(({ path, line }) => [...line.matchAll(/\$\{[^{}]*\.(displayName|email)\b[^{}]*\}/g)]
    .filter(match => !match[0].includes('escapeHtml(')).map(match => `${path}: ${match[0]}`));
  assert.deepEqual(unsafe, []);
});

test('23: Firebase anahtarı depoda değil', () => {
  assert.match(read('firebase-config.js'), /apiKey: '__FIREBASE_API_KEY__'/);
});

test('29: erişilebilirlik denetimi bütün sayfalarda temiz', () => {
  assert.deepEqual(pages.flatMap(path => auditAccessibility(path, read(path)).errors), []);
});

test('30: statik testler ve denetimler eksiksiz çalıştırılıyor', () => {
  const command = JSON.parse(read('package.json')).scripts['test:static'];
  const suites = readdirSync(new URL('./', import.meta.url)).filter(name => name.endsWith('.test.mjs') && name !== 'firestore.rules.test.mjs');
  assert.deepEqual(suites.filter(name => !command.includes(name)), []);
});

test('32: her oyun katalogda, Rekorlarım\'da, kurallarda, README\'de ve rehberde; kapağı var', () => {
  const catalog = read('catalog.js');
  const listed = [...catalog.matchAll(/\{ id: '([^']+)'[^\n]*? title: '([^']+)'[^\n]*?image: '([^']+)'/g)].map(([, id, title, image]) => ({ id, title, image }));
  assert.deepEqual(listed.map(game => game.id).sort(), [...games].sort());
  assert.deepEqual(listed.filter(game => !has(game.image)).map(game => game.image), []);
  const mentions = (path, game) => new RegExp(`(^|[^\\w-])['"\`]?(games/)?${game}/?['"\`]?\\s*[:,\\]\`]`, 'm').test(read(path));
  assert.deepEqual(failing(games, game => read('docs/GELISTIRICI-REHBERI.md').includes(`\`games/${game}/\``)), [], 'geliştirici rehberi');
  const readme = read('README.md');
  assert.deepEqual(listed.filter(game => !readme.includes(game.title)).map(game => game.title), [], 'README.md');
  assert.ok(readme.includes(`${games.length} mini oyunu`), 'README.md oyun sayısı güncel değil');
  assert.deepEqual(failing(games, game => mentions('rekorlarim/records.js', game)), [], 'records.js');
  assert.deepEqual(failing(games, game => mentions('firestore.rules', game)), [], 'firestore.rules');
  assert.deepEqual(failing(games, game => mentions('firebase-client.js', game)), [], 'firebase-client.js');
});

test('34: araç çıktıları ve kişisel ayarlar git dışında', () => {
  const ignored = read('.gitignore').split(/\r?\n/);
  assert.deepEqual(['node_modules/', '.playwright-mcp/', '.codex-remote-attachments/', '.claude/settings.local.json'].filter(entry => !ignored.includes(entry)), []);
});

test('12: Okey çift tıklamayı yeniden çizilen taş öğesine değil taşın kimliğine bağlıyor', () => {
  const script = read('games/okey/script.js');
  assert.doesNotMatch(script, /addEventListener\('dblclick'/);
  assert.match(script.match(/function tapTile\([\s\S]*?\n\}/)[0], /lastTap\.tileId === tileId/);
});

test('28: canlıya yalnızca main yayımlanır, testler yayın yetkisi taşımaz', () => {
  for (const name of ['deploy-pages.yml', 'deploy-firestore-rules.yml']) {
    const workflow = read(`.github/workflows/${name}`).replaceAll('\r\n', '\n');
    assert.match(workflow.slice(workflow.indexOf('\n  deploy:')), /if: github\.event_name != 'pull_request' && github\.ref == 'refs\/heads\/main'/, name);
    assert.doesNotMatch(workflow.slice(0, workflow.indexOf('\n  deploy:')), /: write/, name);
  }
});

test('12: hesap penceresinde hata mesajı yazılanları silmiyor', () => {
  const caught = [...read('account.js').matchAll(/catch \(\w+\) \{[\s\S]*?\n\s*\}/g)].map(match => match[0]).filter(body => body.includes('submit.disabled = false'));
  assert.equal(caught.length, 3);
  assert.deepEqual(caught.filter(body => !body.includes('showError(') || body.includes('renderDialog(')), []);
});

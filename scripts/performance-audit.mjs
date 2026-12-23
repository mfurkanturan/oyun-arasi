import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function getFileSize(relPath) {
  const p = path.join(rootDir, relPath);
  return fs.existsSync(p) ? fs.statSync(p).size : 0;
}

const htmlSize = getFileSize('index.html');
const cssSize = getFileSize('styles.css') + getFileSize('account.css') + getFileSize('site-header.css');
const jsSize = getFileSize('account.js') + getFileSize('catalog.js') + getFileSize('library.js') + getFileSize('home.js');

// Count games in catalog.js
const catalogContent = fs.readFileSync(path.join(rootDir, 'catalog.js'), 'utf8');
const gamesCount = (catalogContent.match(/id:\s*['"][^'"]+['"]/g) || []).length;
const withImagesCount = (catalogContent.match(/image:\s*['"][^'"]+['"]/g) || []).length;

// Count DOM elements in index.html
const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
const tagMatches = html.match(/<[a-z0-9-]+/gi) || [];

console.log(JSON.stringify({
  htmlBytes: htmlSize,
  cssBytes: cssSize,
  jsBytes: jsSize,
  totalCodeKb: Math.round((htmlSize + cssSize + jsSize) / 1024),
  gamesCount,
  withImagesCount,
  domElementCount: tagMatches.length
}, null, 2));

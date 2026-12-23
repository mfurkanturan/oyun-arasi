// Ortak sayfa parçalarını (scripts/page-parts.mjs) bütün sayfalara yazar: npm run pages
import { readFileSync, writeFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { ROOT, siteFiles } from './asset-refs.mjs';
import { applyParts } from './page-parts.mjs';

let changed = 0;
for (const file of siteFiles().filter(name => name.endsWith('.html'))) {
  const path = relative(ROOT, file).split(sep).join('/');
  if (path.startsWith('tools/')) continue;
  const before = readFileSync(file, 'utf8');
  const after = applyParts(path, before);
  if (after !== before) { writeFileSync(file, after); changed += 1; }
}
console.log(`Ortak parçalar yazıldı (${changed} sayfa değişti).`);

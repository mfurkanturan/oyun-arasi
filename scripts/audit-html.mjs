// Bütün sayfaları .htmlhintrc kurallarıyla denetler; hata varsa 1 koduyla çıkar.
import { readFileSync } from 'node:fs';
import { relative } from 'node:path';
import htmlhint from 'htmlhint';
import { ROOT, siteFiles } from './asset-refs.mjs';

const rules = JSON.parse(readFileSync(new URL('../.htmlhintrc', import.meta.url), 'utf8'));
const pages = siteFiles().filter(path => path.endsWith('.html'));
let errors = 0;
for (const path of pages) {
  for (const issue of htmlhint.HTMLHint.verify(readFileSync(path, 'utf8'), rules)) {
    errors += 1;
    console.error(`✖ ${relative(ROOT, path)}:${issue.line} ${issue.message} (${issue.rule.id})`);
  }
}
console.log(`HTML: ${pages.length} sayfa, ${errors} hata.`);
process.exitCode = errors ? 1 : 0;

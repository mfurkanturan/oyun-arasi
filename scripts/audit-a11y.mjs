// Sayfalardaki temel erişilebilirlik hataları: görselde alt, düğme ve alanda erişilebilir ad.
//   npm run audit:a11y  → hata varsa 1 koduyla çıkar.
import { readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT, siteFiles } from './asset-refs.mjs';

export function auditAccessibility(name, html) {
  const errors = [];
  let checks = 0;
  const attr = (attrs, key) => new RegExp(`\\b${key}\\s*=\\s*["'][^"']+["']`, 'i').test(attrs);

  for (const [tag, attrs] of html.matchAll(/<img\b([^>]*)>/gi)) {
    checks += 1;
    if (!/\balt\s*=\s*["'][^"']*["']/i.test(attrs)) errors.push(`${name}: <img> alt eksik → ${tag.slice(0, 70)}`);
  }
  for (const [tag, attrs, inner] of html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)) {
    checks += 1;
    const text = inner.replace(/<[^>]*>/g, '').trim();
    const image = /<img\b[^>]*\balt\s*=\s*["'][^"']+["']/i.test(inner);
    if (!attr(attrs, 'aria-label') && !attr(attrs, 'aria-labelledby') && !text && !image) errors.push(`${name}: <button> adı eksik → ${tag.slice(0, 70)}`);
  }
  for (const match of html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
    const [tag, , attrs] = match;
    if (/type\s*=\s*["']hidden["']/i.test(attrs)) continue;
    checks += 1;
    const id = attrs.match(/\bid\s*=\s*["']([^"']+)["']/i)?.[1];
    const before = html.slice(0, match.index);
    const wrapped = before.lastIndexOf('<label') > before.lastIndexOf('</label>');
    if (!attr(attrs, 'aria-label') && !attr(attrs, 'aria-labelledby') && !wrapped && !(id && html.includes(`for="${id}"`))) errors.push(`${name}: alan etiketi eksik → ${tag.slice(0, 70)}`);
  }
  return { checks, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pages = siteFiles().map(path => relative(ROOT, path).split(sep).join('/')).filter(path => path.endsWith('.html') && !path.startsWith('tools/'));
  const results = pages.map(path => auditAccessibility(path, readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')));
  const errors = results.flatMap(result => result.errors);
  errors.forEach(error => console.error(`✖ ${error}`));
  console.log(`Erişilebilirlik: ${pages.length} sayfa, ${results.reduce((sum, result) => sum + result.checks, 0)} öğe, ${errors.length} hata.`);
  process.exitCode = errors.length ? 1 : 0;
}

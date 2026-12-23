// Bütün denetimleri aynı anda çalıştırır. Biri bile başarısızsa komut da başarısız olur (CI bunu kullanır).
import { exec } from 'node:child_process';

const audits = ['audit:a11y', 'audit:html', 'audit:css'];
const results = await Promise.all(audits.map(name => new Promise(resolve => {
  exec(`npm run --silent ${name}`, (error, stdout, stderr) => resolve({ name, ok: !error, output: `${stdout}${stderr}`.trim() }));
})));
for (const { name, ok, output } of results) console.log(`${ok ? '✔' : '✖'} ${name}${output ? `\n${output}` : ''}\n`);
const failed = results.filter(result => !result.ok).length;
console.log(`Denetim: ${results.length - failed}/${results.length} başarılı.`);
process.exitCode = failed ? 1 : 0;

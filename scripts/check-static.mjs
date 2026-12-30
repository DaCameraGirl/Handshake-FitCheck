// Static checks that need no browser: every local file the page references exists,
// and every id referenced by aria attributes or labels exists in index.html.
import { readFileSync, existsSync } from 'node:fs';
const html = readFileSync('index.html', 'utf8');
let failed = 0;
const fail = (m) => { console.error(`FAIL ${m}`); failed++; };
for (const [, ref] of html.matchAll(/(?:src|href)="([^"#][^"]*)"/g)) {
  if (/^https?:/.test(ref)) continue;
  if (!existsSync(ref)) fail(`missing file ${ref}`);
}
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
ids.add('dlg-detail-title'); // rendered by app.js when the details dialog opens
for (const [, attr, val] of html.matchAll(/(aria-labelledby|aria-describedby|for|aria-controls)="([^"]+)"/g)) {
  for (const id of val.split(/\s+/)) if (!ids.has(id)) fail(`${attr} points to missing id ${id}`);
}
for (const [, h] of html.matchAll(/href="#([^"]+)"/g)) {
  if (!ids.has(h) && !['discover', 'insights', 'tracker', 'compare', 'dismissed', 'profile'].includes(h)) fail(`hash link #${h} has no target`);
}
if (!/Prototype with made-up data/.test(html)) fail('prototype notice missing');
if (!/not affiliated with or endorsed by Handshake/.test(html)) fail('Handshake disclaimer missing');
if (!/Angela Hudson Nelson/.test(html)) fail('creator attribution missing');
console.log(failed ? `${failed} problem(s)` : 'static checks passed');
process.exit(failed ? 1 : 0);

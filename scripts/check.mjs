import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publicDir = resolve(root, 'public');
const html = readFileSync(resolve(publicDir, 'index.html'), 'utf8');
assert.match(html, /<html\s+lang="en"/);
assert.match(html, /name="viewport"/);
assert.match(html, /<title>[^<]+<\/title>/);

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML IDs');
const links = [...html.matchAll(/\b(?:href|src)="([^"]+)"/g)].map(m => m[1]);
for (const link of links) {
  if (link.startsWith('#')) {
    if (link.length > 1) assert.ok(ids.includes(link.slice(1)), `Missing anchor: ${link}`);
  } else if (!/^(https?:|mailto:|data:)/.test(link)) {
    assert.ok(existsSync(resolve(publicDir, link.split(/[?#]/)[0])), `Missing asset: ${link}`);
  }
}
const pdf = readFileSync(resolve(publicDir, 'Shorya_Mittal_Resume.pdf'));
assert.equal(pdf.subarray(0, 4).toString(), '%PDF', 'Invalid resume PDF');
const syntax = spawnSync(process.execPath, ['--check', resolve(publicDir, 'script.js')], { encoding: 'utf8' });
assert.equal(syntax.status, 0, syntax.stderr || 'JavaScript syntax check failed');
const js = readFileSync(resolve(publicDir, 'script.js'), 'utf8');
for (const match of html.matchAll(/data-project="([^"]+)"/g)) {
  assert.ok(js.includes(`${match[1]}:{`), `Missing project notes: ${match[1]}`);
}
console.log('Portfolio checks passed. Ready to publish public/ on Render.');

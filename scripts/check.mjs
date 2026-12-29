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

assert.ok(readFileSync(resolve(publicDir, 'Shorya-Mittal.pdf')).equals(pdf), 'Keep the legacy PDF link current');
assert.equal([...html.matchAll(/<article\b/g)].length, 10);
for (const id of ['relay','cinepulse','pitchviva','agrinex','sentinel','leads','changeloop','groundcheck','mentor','prism']) {
 assert.ok(html.includes('<article id="' + id + '"'), 'Missing project ' + id);
}
assert.match(html, /href="relay\/"/);
assert.equal([...html.matchAll(/class="tech-method"/g)].length,8);
assert.match(html,/id="technical"/);
assert.equal([...html.matchAll(/class="reviewer-card"/g)].length,4);
assert.ok(existsSync(resolve(publicDir,'relay/index.html')));
for (const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
 const syntax = spawnSync(process.execPath, ['--check'], {input:script,encoding:'utf8'});
 assert.equal(syntax.status,0,syntax.stderr);
}
assert.equal([...html.matchAll(/download="Shorya-Mittal.pdf"/g)].length, 2);
for (const file of ['interactions.js','cinepulse/app.js','cinepulse/copilot_engine.js']) {
 const syntax = spawnSync(process.execPath, ['--check', resolve(publicDir,file)], {encoding:'utf8'});
 assert.equal(syntax.status, 0, syntax.stderr || 'JavaScript syntax check failed');
}
const catalog = JSON.parse(readFileSync(resolve(publicDir,'cinepulse/catalog.json'),'utf8'));
assert.equal(catalog.length,50);
for (const name of ['explorer.jpg','studio.jpg','forecast.jpg','cinepulse/index.html']) assert.ok(existsSync(resolve(publicDir,name)));
for (const path of ['groundcheck/index.html','groundcheck/report.js','changeloop/index.html']) assert.ok(existsSync(resolve(publicDir,path)),`Missing reviewer asset: ${path}`);
const reportScript=readFileSync(resolve(publicDir,'groundcheck/report.js'),'utf8');
const report=JSON.parse(reportScript.replace(/^window\.GROUNDCHECK=/,'').trim().replace(/;$/,''));
assert.equal(report.split.test,216);
assert.equal(report.metrics.naive.false_supports,89);
assert.equal(report.metrics.selective.false_supports,5);
assert.equal(report.metrics.reference.correct,216);
console.log('Portfolio checks passed. Ready to publish public/ on Render.');

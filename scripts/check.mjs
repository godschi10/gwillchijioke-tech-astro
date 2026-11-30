#!/usr/bin/env node
// Lightweight repository check used by `npm run check`.
// It validates every captured JSON fixture and syntax-checks the shipped JS.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import './site-env.mjs';

const root = process.cwd();
let failures = 0;
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(file));
    else out.push(file);
  }
  return out;
}

for (const file of walk(path.join(root, 'src/data'))) {
  if (!file.endsWith('.json')) continue;
  try { JSON.parse(fs.readFileSync(file, 'utf8')); }
  catch (error) { failures++; console.error(`JSON FAIL ${path.relative(root, file)}: ${error.message}`); }
}

const dataFiles = walk(path.join(root, 'src/data')).filter((file) => file.endsWith('.json'));

for (const file of dataFiles) {
  const raw = fs.readFileSync(file, 'utf8');
  if (file.endsWith(`${path.sep}ad-slots.json`) && /width=\\"auto\\"|height=\\"auto\\"/.test(raw)) {
    failures++;
    console.error(`IMG_DIM_FAIL ${path.relative(root, file)}: captured image uses auto dimensions`);
  }
  if (raw.includes('gwillchijioke.qzz.io')) {
    failures++;
    console.error(`OLD_ORIGIN_FAIL ${path.relative(root, file)}: old CMS origin remains in content`);
  }
  if (file.endsWith(`${path.sep}home.json`) && (raw.includes('\\u2014') || raw.includes('\u2014'))) {
    failures++;
    console.error(`EM_DASH_FAIL ${path.relative(root, file)}: homepage copy contains an em dash`);
  }
}

for (const dir of ['posts', 'tools']) {
  const seen = new Set();
  for (const file of dataFiles.filter((file) => file.includes(`${path.sep}${dir}${path.sep}`))) {
    const value = JSON.parse(fs.readFileSync(file, 'utf8'));
    const key = String(value.slug || '');
    if (!key) {
      failures++;
      console.error(`SLUG_FAIL ${path.relative(root, file)}: missing slug`);
    } else if (seen.has(key)) {
      failures++;
      console.error(`SLUG_DUP_FAIL ${dir}: ${key}`);
    }
    seen.add(key);
  }
}

for (const file of walk(path.join(root, 'public/js'))) {
  if (!file.endsWith('.js')) continue;
  try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
  catch (error) { failures++; console.error(`JS FAIL ${path.relative(root, file)}`); }
}

if (failures) {
  console.error(`check: ${failures} failure(s)`);
  process.exit(1);
}
console.log('check: JSON and JS syntax OK');

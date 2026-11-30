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

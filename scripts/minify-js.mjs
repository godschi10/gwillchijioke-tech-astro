#!/usr/bin/env node
/**
 * Minify the hand-written /public scripts after Astro copies them.
 * Generated _astro bundles are already minified; this targets js/*.js only.
 */
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { transform } from 'esbuild';

const dir = join(process.cwd(), 'dist', 'js');
let files = 0;
let before = 0;
let after = 0;
try {
  const entries = await readdir(dir);
  for (const name of entries.filter((n) => n.endsWith('.js'))) {
    const path = join(dir, name);
    const source = await readFile(path, 'utf8');
    const result = await transform(source, {
      loader: 'js',
      minify: true,
      target: 'es2020',
      legalComments: 'none',
    });
    before += Buffer.byteLength(source);
    after += Buffer.byteLength(result.code);
    await writeFile(path, result.code);
    files++;
  }
} catch (err) {
  // A build without JS should not fail the whole site.
  if (err && err.code !== 'ENOENT') throw err;
}
let cssFiles = 0;
let cssBefore = 0;
let cssAfter = 0;
for (const dir of [join(process.cwd(), 'dist', 'css'), join(process.cwd(), 'dist', '_astro')]) {
  try {
    const entries = await readdir(dir);
    for (const name of entries.filter((n) => n.endsWith('.css'))) {
      const path = join(dir, name);
      const source = await readFile(path, 'utf8');
      const result = await transform(source, { loader: 'css', minify: true });
      cssBefore += Buffer.byteLength(source);
      cssAfter += Buffer.byteLength(result.code);
      await writeFile(path, result.code);
      cssFiles++;
    }
  } catch (err) {
    if (err && err.code !== 'ENOENT') throw err;
  }
}
console.log(`minify-js: ${files} scripts, ${(before / 1024).toFixed(1)} KB -> ${(after / 1024).toFixed(1)} KB`);
console.log(`minify-css: ${cssFiles} stylesheets, ${(cssBefore / 1024).toFixed(1)} KB -> ${(cssAfter / 1024).toFixed(1)} KB`);

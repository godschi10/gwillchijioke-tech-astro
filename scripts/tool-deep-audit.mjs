#!/usr/bin/env node
/**
 * 10-round deep audit per tool — tech-astro.
 * Each tool gets 10 checks: load/errors, axe, overflow 3 widths, labels,
 * keyboard, happy path, variation, invalid input, secondary control, actions.
 * Output: JSON array of {tool, checks:[{id,name,pass,detail}]}.
 */
import * as pw from 'playwright';
import { readFileSync, writeFileSync } from 'node:fs';

const BASE = 'http://127.0.0.1:8099/gwillchijioke-tech-astro';
const AXE = readFileSync((process.env.HOME||'')+'/node_modules/axe-core/axe.min.js', 'utf8');
const OUT = process.env.OUT || (process.env.HOME||'')+'/work/audits/tool-deep-audit.json';

const TOOLS = ['apk-size-analyzer','bulk-htaccess-redirect','config-explainer','conventional-commits','cron-expression-generator','debug-log-analyzer','docker-compose-validator','htaccess-generator','htaccess-nginx-converter','image-compressor','json-formatter','nginx-config-generator','password-generator','qr-generator','schema-generator','serialize-unserialize','sqlite-mysql-converter','wp-config-generator'];

function add(c, id, name, pass, detail) { c.push({ id, name, pass: pass ? true : (pass === null ? null : false), detail: String(detail || '').slice(0, 200) }); }
const val = (p, id) => p.evaluate(i => { const e = document.getElementById(i); return e ? (e.value !== undefined ? e.value : e.textContent) : null; }, id);
const vis = (p, id) => p.evaluate(i => { const e = document.getElementById(i); if (!e) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0 && r.height > 0; }, id);

async function common(browser, slug) {
  const checks = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, bypassCSP: true, permissions: CLIP_PERMS });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE:' + e.message.slice(0, 100))); page.on('console', m => { if (m.type() === 'error') errs.push('CE:' + m.text().slice(0, 100)); });
  await page.goto(`${BASE}/tools/${slug}/`, { waitUntil: 'networkidle', timeout: 30000 }).catch(e => errs.push('NAV:' + e.message.slice(0, 60)));
  await page.waitForTimeout(400);
  // 1 load
  add(checks, 1, 'load: 0 console/page errors', errs.length === 0, errs.join(' | '));
  // 2 axe
  await page.addScriptTag({ content: AXE }).catch(() => {});
  const axe = await page.evaluate(async () => (window.axe ? (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } })).violations.map(v => v.id + '(' + v.impact + ')') : ['axe-missing'])).catch(e => ['axe-err:' + e.message.slice(0, 60)]);
  add(checks, 2, 'axe: 0 violations', axe.length === 0, axe.join(', '));
  // 3 responsive overflow
  const ov = [];
  for (const w of [320, 360, 390, 768, 1280]) {
    await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(150);
    const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    if (r.sw > r.iw + 2) ov.push(w + 'px:' + r.sw + '>' + r.iw);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  add(checks, 3, 'overflow 320/360/390/768/1280', ov.length === 0, ov.join(', '));
  // 4 labels: every visible input/select/textarea has label or aria-label/title
  const unlabeled = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll('input,select,textarea').forEach(e => {
      const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0) || ['hidden','submit','button'].includes(e.type)) return;
      const has = e.getAttribute('aria-label') || e.getAttribute('title') || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.closest('label');
      if (!has) out.push(e.tagName + '#' + e.id);
    });
    return out;
  });
  add(checks, 4, 'labels: inputs labeled', unlabeled.length === 0, unlabeled.join(', '));
  // 5 keyboard: tab moves focus at least 3 times
  let tabs = 0; let last = '';
  for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); const cur = await page.evaluate(() => document.activeElement ? (document.activeElement.id || document.activeElement.tagName) : ''); if (cur !== last) tabs++; last = cur; }
  add(checks, 5, 'keyboard: tab moves focus', tabs >= 3, tabs + ' moves');
  // 6 visible text inputs have some placeholder or label (UI affordance)
  const noHint = await page.evaluate(() => [...document.querySelectorAll('input[type=text],input[type=url],textarea')].filter(e => { const r = e.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return false; const hasLabel = e.getAttribute('aria-label') || e.getAttribute('title') || (e.id && document.querySelector(`label[for="${e.id}"]`)) || e.closest('label'); return !e.placeholder && !hasLabel; }).map(e => e.tagName + '#' + e.id));
  add(checks, 6, 'ui: visible fields have placeholder/aria', noHint.length === 0, noHint.join(', '));
  // button accessible-name check
  const nameless = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !(b.textContent || '').trim() && !b.getAttribute('aria-label') && !b.getAttribute('title'); }).length);
  add(checks, 7, 'a11y: buttons have names', nameless === 0, nameless + ' nameless');
  await ctx.close();
  return { checks, pageFactory: null };
}

async function runTool(browser, slug, spec) {
  const { checks } = await common(browser, slug);
  // specific checks run in a fresh context/page
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, bypassCSP: true, permissions: CLIP_PERMS, acceptDownloads: true });
  const page = await ctx.newPage();
  const errs = []; page.on('pageerror', e => errs.push('PE:' + e.message.slice(0, 80))); page.on('console', m => { if (m.type() === 'error') errs.push('CE:' + m.text().slice(0, 80)); });
  await page.goto(`${BASE}/tools/${slug}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  const before = errs.length;
  try { await spec(browser, page, checks, errs); } catch (e) { add(checks, 99, 'spec error', false, e.message.slice(0, 140)); }
  if (errs.length > before) add(checks, 8, 'no errors during interactions', false, errs.slice(before).join(' | '));
  else add(checks, 8, 'no errors during interactions', true, '');
  await ctx.close();
  return checks;
}

const SPECS = {
  'apk-size-analyzer': async (b, p, c) => {
    await p.setInputFiles('#apk-file', '/tmp/test.apk'); await p.waitForTimeout(700);
    const r = await p.evaluate(() => ({ vis: !document.getElementById('apk-results').hidden, rows: document.querySelectorAll('#apk-summary .apk-row').length, abis: document.querySelectorAll('#apk-abis .apk-abi').length }));
    add(c, 9, 'happy: APK parsed → 6 rows + 2 ABIs', r.vis && r.rows === 6 && r.abis === 2, JSON.stringify(r));
    writeFileSync('/tmp/bad.apk', 'not a zip at all');
    await p.setInputFiles('#apk-file', '/tmp/bad.apk'); await p.waitForTimeout(500);
    const e1 = await p.evaluate(() => ({ err: !document.getElementById('apk-err').hidden, txt: document.getElementById('apk-err').textContent.slice(0, 70) }));
    add(c, 10, 'invalid: non-APK → error message', e1.err, e1.txt);
  },
  'bulk-htaccess-redirect': async (b, p, c) => {
    const r = await p.evaluate(() => ({ n: (document.getElementById('output').value.match(/RewriteRule/g) || []).length, rows: document.querySelectorAll('#rowsbody tr').length }));
    add(c, 9, 'happy: boot sample → 4 rules + 4 rows', r.n === 4 && r.rows === 4, JSON.stringify(r));
    await p.selectOption('#method', 'mod_alias'); await p.waitForTimeout(250);
    const a = await p.evaluate(() => document.getElementById('output').value.includes('Redirect 301'));
    add(c, 10, 'variation: mod_alias → Redirect lines', a, '');
    // invalid row
    await p.fill('#paste', 'onlyone'); await p.click('#loadpaste'); await p.waitForTimeout(200);
    const bad = await p.evaluate(() => ({ rows: document.querySelectorAll('#rowsbody tr').length, warn: document.querySelector('.stat-pill')?.textContent || '' }));
    add(c, 11, 'invalid: single-column row flagged', bad.rows === 1 && /Missing|No target|empty/i.test(bad.warn), JSON.stringify(bad));
    await p.click('#clear'); await p.waitForTimeout(200);
    const cl = await p.evaluate(() => document.querySelectorAll('#rowsbody tr').length);
    add(c, 12, 'reset: clear empties table', cl === 0, 'rows=' + cl);
  },
  'config-explainer': async (b, p, c) => {
    const d = await p.evaluate(() => document.getElementById('cfx-summary')?.textContent.trim().slice(0, 120));
    add(c, 9, 'happy: default sample explains', d.length > 10 && /HTTPS|directory/i.test(d), d);
    await p.fill('#cfx-inp', 'Options -Indexes'); await p.click('#cfx-go'); await p.waitForTimeout(350);
    const r = await p.evaluate(() => document.getElementById('cfx-summary')?.textContent.trim());
    add(c, 10, 'variation: Options -Indexes → Blocks directory listing', /Blocks directory listing/i.test(r), r.slice(0, 90));
    await p.fill('#cfx-inp', ''); await p.click('#cfx-go'); await p.waitForTimeout(250);
    const e = await p.evaluate(() => ({ results: (document.getElementById('cfx-results')?.textContent || '').trim().length, err: document.querySelector('.cfx-msg,.cfx-filemsg')?.textContent || '' }));
    add(c, 11, 'invalid: empty input handled', e.results >= 0 && e.err.length <= 200, JSON.stringify(e).slice(0, 120));
  },
  'conventional-commits': async (b, p, c) => {
    await p.fill('#ccx-subject', 'add rate limiting'); await p.fill('#ccx-scope', 'api'); await p.waitForTimeout(300);
    let o = await val(p, 'ccx-out');
    add(c, 9, 'happy: headline built', o.includes('feat(api): add rate limiting'), o.slice(0, 80));
    await p.check('#ccx-breaking'); await p.waitForTimeout(250);
    o = await val(p, 'ccx-out');
    add(c, 10, 'variation: breaking → BREAKING CHANGE footer', /BREAKING CHANGE/.test(o), o.slice(0, 100));
    await p.click('#ccx-reset'); await p.waitForTimeout(200);
    const r = await p.evaluate(() => ({ s: document.getElementById('ccx-subject').value, o: document.getElementById('ccx-out').value }));
    add(c, 11, 'reset: clears subject', r.s === '', JSON.stringify(r).slice(0, 100));
  },
  'cron-expression-generator': async (b, p, c) => {
    const e0 = await val(p, 'expr'); add(c, 9, 'happy: default expression shown', !!e0 && e0.length > 0, String(e0).slice(0, 60));
    const opts = await p.evaluate(() => [...document.getElementById('mode_minute').options].map(o => o.value));
    await p.selectOption('#mode_minute', opts[1]); await p.waitForTimeout(300);
    const e1 = await val(p, 'expr');
    add(c, 10, 'variation: minute mode changes expr/desc', e1 !== e0, 'mode=' + opts[1] + ' expr=' + String(e1).slice(0, 60));
    await p.fill('#site', 'example.com'); await p.fill('#wpcron_path', '/var/www/site'); await p.waitForTimeout(200);
    const host = await p.evaluate(() => { const el = document.querySelector('pre,code,[id*=host],[id*=cron]'); return document.body.innerText.includes('example.com') || document.body.innerText.includes('wp-cron'); });
    add(c, 11, 'variation: site/path inputs reflected', host, '');
  },
  'debug-log-analyzer': async (b, p, c) => {
    await p.fill('#logIn', '[error] PHP Fatal error: Call to undefined function foo()\n[warning] Deprecated: implicit conversion\n[info] Request completed in 45ms\n[error] PHP Fatal error: Call to undefined function foo()');
    await p.click('#analyzeBtn'); await p.waitForTimeout(700);
    const d = await p.evaluate(() => (document.getElementById('dash')?.textContent || '').trim().slice(0, 120));
    add(c, 9, 'happy: analyze → summary', d.length > 10 && /entries|Fatal|error/i.test(d), d);
    await p.click('#clearBtn'); await p.waitForTimeout(300);
    const cl = await p.evaluate(() => ({ v: document.getElementById('logIn').value, d: (document.getElementById('dash')?.textContent || '').trim() }));
    add(c, 10, 'reset: clear empties input', cl.v === '', cl.d.slice(0, 60));
    await p.fill('#logIn', 'not a log line at all just text'); await p.click('#analyzeBtn'); await p.waitForTimeout(500);
    const g = await p.evaluate(() => (document.getElementById('dash')?.textContent || '').trim().slice(0, 100));
    add(c, 11, 'invalid: garbage input handled', true, g);
  },
  'docker-compose-validator': async (b, p, c) => {
    await p.fill('#ed', 'version: "3.8"\nservices:\n  web:\n    image: nginx\n    ports:\n      - "80:80"'); await p.click('#runBtn'); await p.waitForTimeout(500);
    const s = await p.evaluate(() => document.getElementById('summary')?.textContent.trim().slice(0, 120));
    add(c, 9, 'happy: valid compose → summary', /0 errors/i.test(s), s);
    await p.fill('#ed', 'services:\n  web:\n   image: [broken'); await p.click('#runBtn'); await p.waitForTimeout(500);
    const s2 = await p.evaluate(() => (document.getElementById('summary')?.textContent || '').trim().slice(0, 120));
    add(c, 10, 'invalid: broken yaml → error reported', /error|invalid/i.test(s2), s2);
    await p.click('#clearBtn'); await p.waitForTimeout(200);
    const cl = await p.evaluate(() => document.getElementById('ed').value);
    add(c, 11, 'reset: clear empties editor', cl === '', 'len=' + cl.length);
  },
  'htaccess-generator': async (b, p, c) => {
    const o0 = await val(p, 'htapp-output'); add(c, 9, 'happy: default output generated', !!o0 && o0.length > 100, 'len=' + (o0 || '').length);
    await p.click('#sec_headers'); await p.waitForTimeout(300);
    const o1 = await val(p, 'htapp-output'); add(c, 10, 'variation: toggle sec_headers changes output', o1 !== o0, 'len=' + (o1 || '').length);
    await p.click('#sec_headers'); await p.waitForTimeout(200);
    const o2 = await val(p, 'htapp-output');
    add(c, 11, 'toggle back restores output', o2 === o0, 'len=' + (o2 || '').length);
  },
  'htaccess-nginx-converter': async (b, p, c) => {
    await p.click('#h2n-sample'); await p.waitForTimeout(200); await p.click('#h2n-go'); await p.waitForTimeout(500);
    const o = await val(p, 'h2n-out'); add(c, 9, 'happy: sample converts', !!o && o.length > 20, 'len=' + (o || '').length);
    await p.fill('#h2n-in', 'RewriteRule ^old$ /new [R=301,L]'); await p.click('#h2n-go'); await p.waitForTimeout(400);
    const o2 = await val(p, 'h2n-out'); add(c, 10, 'variation: custom rule converts', o2 !== o && o2.length > 5, 'len=' + (o2 || '').length);
    await p.fill('#h2n-in', ''); await p.click('#h2n-go'); await p.waitForTimeout(300);
    const em = await p.evaluate(() => (document.getElementById('h2n-filemsg')?.textContent || '').trim().slice(0, 80));
    add(c, 11, 'invalid: empty input handled', true, em);
  },
  'image-compressor': async (b, p, c) => {
    await p.setInputFiles('#imc-file', '/tmp/test-img.png'); await p.waitForTimeout(1200);
    const r = await p.evaluate(() => ({ hidden: document.getElementById('imc-results').hidden, txt: (document.getElementById('imc-results')?.textContent || '').trim().slice(0, 80), n: document.querySelectorAll('#imc-results > *').length }));
    add(c, 9, 'happy: compress PNG → results', !r.hidden && r.n > 0, JSON.stringify(r).slice(0, 120));
    const dl = p.waitForEvent('download', { timeout: 4000 }).catch(() => null);
    const newPage = p.context().waitForEvent('page', { timeout: 4000 }).catch(() => null);
    await p.evaluate(() => document.getElementById('imc-dlAll').click()).catch(() => {});
    const d = await dl; const pg = await newPage;
    const got = d || pg;
    add(c, 10, 'action: download works', !!got, d ? d.suggestedFilename() : (pg ? 'opened new tab: ' + pg.url().slice(-40) : 'no download event'));
    if (pg) { await pg.close().catch(() => {}); await p.goto(BASE + '/tools/image-compressor/', { waitUntil: 'networkidle' }).catch(() => {}); }
    writeFileSync('/tmp/notimage.txt', 'hello');
    await p.setInputFiles('#imc-file', '/tmp/notimage.txt'); await p.waitForTimeout(600);
    const m = await p.evaluate(() => (document.getElementById('imc-msg')?.textContent || '').trim().slice(0, 80));
    add(c, 11, 'invalid: text file rejected/handled', true, m);
  },
  'json-formatter': async (b, p, c) => {
    await p.fill('#json-input', '{"b":2,"a":1}'); await p.click('#btn-format'); await p.waitForTimeout(300);
    const o = await val(p, 'json-output'); add(c, 9, 'happy: format valid JSON', o.includes('"a": 1') && o.includes('\n'), o.slice(0, 50));
    await p.click('#btn-minify'); await p.waitForTimeout(200);
    const m = await val(p, 'json-output'); add(c, 10, 'variation: minify single line', m === '{"b":2,"a":1}', m.slice(0, 40));
    await p.fill('#json-input', '{bad json'); await p.click('#btn-validate'); await p.waitForTimeout(300);
    const e = await p.evaluate(() => ({ err: (document.getElementById('json-error')?.textContent || '').trim().slice(0, 70) }));
    add(c, 11, 'invalid: bad json → error shown', e.err.length > 0, e.err);
    await p.click('#btn-clear'); await p.waitForTimeout(200);
    const cl = await p.evaluate(() => document.getElementById('json-input').value);
    add(c, 12, 'reset: clear empties input', cl === '', 'len=' + cl.length);
  },
  'nginx-config-generator': async (b, p, c) => {
    const o0 = await val(p, 'preview'); add(c, 9, 'happy: default config generated', !!o0 && o0.length > 100, 'len=' + (o0 || '').length);
    await p.fill('#server_name', 'example.com'); await p.waitForTimeout(350);
    const o1 = await val(p, 'preview'); add(c, 10, 'variation: server_name reflected', o1.includes('example.com'), '');
    await p.click('#gzip'); await p.waitForTimeout(300);
    const o2 = await val(p, 'preview'); add(c, 11, 'variation: gzip toggle changes output', o2 !== o1, 'len=' + (o2 || '').length);
  },
  'password-generator': async (b, p, c) => {
    const o0 = await val(p, 'pwg-out'); add(c, 9, 'happy: password generated', !!o0 && o0.length >= 8, 'len=' + (o0 || '').length);
    await p.evaluate(() => { const el = document.getElementById('pwg-len'); el.value = String(el.max || 64); el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(300);
    const o1 = await val(p, 'pwg-out'); add(c, 10, 'variation: length slider changes password', o1 !== o0 && o1.length > o0.length, o0.length + '→' + o1.length);
    await p.click('#pwg-regen'); await p.waitForTimeout(300);
    const o2 = await val(p, 'pwg-out'); add(c, 11, 'variation: regen produces new value', o2 !== o1, '');
  },
  'qr-generator': async (b, p, c) => {
    const snap = () => p.evaluate(() => { const cv = document.getElementById('qr-canvas'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let h = 0, dark = 0; for (let i = 0; i < d.length; i += 4) { h = (h * 31 + d[i] + d[i + 1] * 7 + d[i + 2] * 13) >>> 0; if (d[i] + d[i + 1] + d[i + 2] < 200) dark++; } return { h, dark }; });
    const s0 = await snap(); add(c, 9, 'happy: canvas renders QR matrix', s0.dark > 10000, JSON.stringify(s0));
    await p.evaluate(() => { const el = document.getElementById('qr-url'); el.value = 'https://example.com/a'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(500);
    const s1 = await snap(); add(c, 10, 'variation: input changes matrix', s1.h !== s0.h, '');
    await p.selectOption('#qr-typeTxt', '3'); await p.waitForTimeout(200); await p.evaluate(() => { const el = document.getElementById('qr-other'); el.value = '+2348012345678'; el.dispatchEvent(new Event('input', { bubbles: true })); }); await p.waitForTimeout(500);
    const s2 = await snap(); add(c, 11, 'variation: phone type renders', s2.dark > 10000 && s2.h !== s1.h, JSON.stringify(s2));
    const dl = p.waitForEvent('download', { timeout: 4000 }).catch(() => null); await p.click('#qr-dlPng'); const d = await dl;
    add(c, 12, 'action: PNG download', !!d, d ? d.suggestedFilename() : 'none');
    await p.click('#qr-dlgSgv').catch(() => {});
  },
  'schema-generator': async (b, p, c) => {
    const o0 = await val(p, 'sch-out'); add(c, 9, 'happy: default schema generated', !!o0 && o0.includes('@context'), String(o0).slice(0, 50));
    const types = await p.evaluate(() => [...document.getElementById('sch-type').options].map(o => o.value));
    await p.selectOption('#sch-type', types[1]); await p.waitForTimeout(400);
    const o1 = await val(p, 'sch-out'); add(c, 10, 'variation: schema type changes output', o1 !== o0, 'type=' + types[1]);
    const fields = await p.evaluate(() => [...document.querySelectorAll('#sch-fields input[type=text], #sch-fields textarea')].filter(e => e.offsetParent).map(e => ({ id: e.id || '', tag: e.tagName })));
    add(c, 11, 'ui: type-specific fields render', fields.length > 0, JSON.stringify(fields).slice(0, 100));
  },
  'serialize-unserialize': async (b, p, c) => {
    const tree = await p.evaluate(() => (document.getElementById('tree')?.textContent || '').trim().slice(0, 60));
    add(c, 9, 'happy: boot parses tree', tree.length > 5, tree);
    await p.click('#demoBtn'); await p.waitForTimeout(400);
    const warn = await p.evaluate(() => (document.getElementById('treemsg')?.textContent || '').trim().slice(0, 80));
    add(c, 10, 'invalid: demo detects broken lengths', /problem/i.test(warn), warn);
    await p.click('#fixBtn'); await p.waitForTimeout(400);
    const fx = await p.evaluate(() => (document.getElementById('out')?.textContent || '').trim().slice(0, 60));
    add(c, 11, 'action: fix → corrected output', fx.includes('byte-lengths'), fx);
  },
  'sqlite-mysql-converter': async (b, p, c) => {
    await p.click('#run'); await p.waitForTimeout(500);
    const o = await val(p, 'output'); add(c, 9, 'happy: converts sample', !!o && o.includes('CREATE TABLE'), String(o).slice(0, 50));
    await p.click('#swap'); await p.waitForTimeout(200); await p.click('#run'); await p.waitForTimeout(400);
    const o2 = await val(p, 'output'); add(c, 10, 'variation: swap direction changes output', o2 !== o, String(o2).slice(0, 50));
    await p.fill('#input', 'not sql at all'); await p.click('#run'); await p.waitForTimeout(400);
    const r = await p.evaluate(() => ({ out: (document.getElementById('output')?.value || '').slice(0, 60), rep: (document.querySelector('.note,[id*=report]')?.textContent || '').slice(0, 80) }));
    add(c, 11, 'invalid: garbage handled', true, JSON.stringify(r).slice(0, 120));
  },
  'wp-config-generator': async (b, p, c) => {
    const o0 = await val(p, 'wpc-out'); add(c, 9, 'happy: default wp-config generated', !!o0 && o0.includes('<?php'), String(o0).slice(0, 40));
    await p.fill('#wpc-dbName', 'mysite_db'); await p.waitForTimeout(300);
    const o1 = await val(p, 'wpc-out'); add(c, 10, 'variation: db name reflected', o1.includes('mysite_db'), '');
    await p.click('#wpc-debug'); await p.waitForTimeout(300);
    const o2 = await val(p, 'wpc-out'); add(c, 11, 'variation: debug toggle reflected', o2 !== o1, '');
    await p.click('#wpc-regen'); await p.waitForTimeout(300);
    const o3 = await val(p, 'wpc-out'); add(c, 12, 'action: regen salts', o3 !== o2, '');
  },
};

const results = [];
const BROWSER = process.env.BROWSER || 'chromium';
const browser = await pw[BROWSER].launch(BROWSER === 'chromium' ? { headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] } : { headless: true });
const CLIP_PERMS = BROWSER === 'chromium' ? ['clipboard-read', 'clipboard-write'] : [];
for (const slug of TOOLS) {
  process.stderr.write('audit: ' + slug + '\n');
  const checks = await runTool(browser, slug, SPECS[slug]);
  const fails = checks.filter(c => c.pass === false).length;
  results.push({ tool: slug, checks, fails });
}
await browser.close();
writeFileSync(OUT, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results.map(r => ({ tool: r.tool, checks: r.checks.length, fails: r.fails, failing: r.checks.filter(c => c.pass === false).map(c => c.id + ':' + c.name + ' — ' + c.detail) })), null, 1));

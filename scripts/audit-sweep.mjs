#!/usr/bin/env node
/**
 * Full bug/UI/UX audit sweep — tech-astro.
 * Reads routes from dist/, loads each at 390px against the local serve,
 * collects console errors, pageerrors, failed requests, horizontal overflow,
 * runs axe-core, and checks internal links.
 * Outputs JSON to stdout (one line per route + summary).
 */
import { chromium } from 'playwright';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const BASE = 'http://127.0.0.1:8099/gwillchijioke-tech-astro';
const DIST = (process.env.HOME||'')+'/work/tech-astro/dist';
const AXE_PATH = (process.env.HOME||'')+'/node_modules/axe-core/axe.min.js';

// Enumerate routes from dist HTML files
function routes() {
  const out = [];
  function walk(dir, prefix) {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, e.name);
      if (e.isDirectory()) walk(full, prefix + '/' + e.name);
      else if (e.name === 'index.html') out.push(prefix + '/' || '/');
      else if (e.name === '404.html') out.push('/404.html');
    }
  }
  walk(DIST, '');
  // dedupe, sort
  return [...new Set(out)].sort();
}

// Check if a URL is internal (same origin as BASE)
function isInternal(href) {
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('data:')) return false;
  try {
    const u = new URL(href, BASE);
    return u.origin === BASE || u.hostname === '127.0.0.1';
  } catch { return false; }
}

async function main() {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const axeSrc = readFileSync(AXE_PATH, 'utf8');
  const allRoutes = routes();
  const results = [];
  const allLinks = new Set();
  const allConsoleErrors = [];
  const allPageErrors = [];
  const allFailedRequests = [];
  const overflowRoutes = [];
  const axeViolations = [];

  // Phase 1a: all routes at 390px — console, pageerror, failed requests, overflow
  for (let i = 0; i < allRoutes.length; i++) {
    const route = allRoutes[i];
    const url = BASE + route;
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, bypassCSP: true });
    const page = await ctx.newPage();
    const consoleErrs = [];
    const pageErrs = [];
    const failedReqs = [];
    page.on('console', m => { if (m.type() === 'error') consoleErrs.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => pageErrs.push(e.message.slice(0, 200)));
    page.on('requestfailed', r => {
      const u = r.url();
      // Skip expected: comments API CORS in headless, analytics
      if (u.includes('gwillchijioke.qzz.io') || u.includes('gravatar') || u.includes('google-analytics')) return;
      failedReqs.push({ url: u.slice(0, 120), failure: r.failure()?.errorText || '?' });
    });
    try {
      await page.goto(url, { waitUntil: 'networkidle', timeout: 25000 });
      await page.waitForTimeout(400);
      // Horizontal overflow
      const overflow = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        innerW: window.innerWidth,
        bodyScrollW: document.body?.scrollWidth || 0,
      }));
      const hasOverflow = overflow.scrollW > overflow.innerW + 2 || overflow.bodyScrollW > overflow.innerW + 2;
      if (hasOverflow) overflowRoutes.push({ route, ...overflow });
      // Collect internal links
      const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.getAttribute('href')));
      for (const l of links) if (isInternal(l)) allLinks.add(l);
      // Axe
      await page.addScriptTag({ content: axeSrc });
      const axeResult = await page.evaluate(async () => {
        return await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'] } });
      });
      const viols = axeResult.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length, description: v.description.slice(0, 100) }));
      if (viols.length) axeViolations.push({ route, violations: viols });
      results.push({ route, status: 'ok', consoleErrs, pageErrs, failedReqs, hasOverflow, overflow, axeCount: viols.length });
    } catch (e) {
      results.push({ route, status: 'error', error: e.message.slice(0, 200), consoleErrs, pageErrs, failedReqs });
    }
    allConsoleErrors.push(...consoleErrs.map(e => ({ route, error: e })));
    allPageErrors.push(...pageErrs.map(e => ({ route, error: e })));
    allFailedRequests.push(...failedReqs.map(r => ({ route, ...r })));
    await ctx.close();
    if ((i + 1) % 20 === 0) process.stderr.write(`sweep: ${i + 1}/${allRoutes.length}\n`);
  }

  // Phase 1b: overflow check at 320/768/1280 on 20 representative routes
  const repRoutes = ['/', '/about/', '/all-posts/', '/case-studies/', '/contact/', '/search/', '/tools/', '/tools/json-formatter/', '/category/android/', '/category/web-dev/', '/category/software/', '/author/gwill/', '/start-here/', '/resources/', '/privacy-policy/', '/disclaimer/', '/404.html', '/redis-object-caching-cheap-vps/', '/cloudflare-worker-ai-a-working-bridge-for-openai-compatible-clients/', '/client-case-study-law-firm-10x-organic-traffic-in-12-months/'];
  const overflowMulti = [];
  for (const route of repRoutes) {
    for (const w of [320, 768, 1280]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      try {
        await page.goto(BASE + route, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(300);
        const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
        if (o.sw > o.iw + 2) overflowMulti.push({ route, width: w, ...o });
      } catch {}
      await ctx.close();
    }
  }

  // Phase 1c: internal link check (HEAD each unique internal link)
  const linkResults = [];
  const linkArr = [...allLinks].slice(0, 300); // cap
  for (const href of linkArr) {
    try {
      const u = new URL(href, BASE);
      const res = await fetch(u.href, { method: 'HEAD', signal: AbortSignal.timeout(8000) });
      if (!res.ok) linkResults.push({ href, status: res.status });
    } catch (e) {
      linkResults.push({ href, status: 'ERR', error: e.message.slice(0, 80) });
    }
  }

  await browser.close();

  // Summary
  const summary = {
    totalRoutes: allRoutes.length,
    okRoutes: results.filter(r => r.status === 'ok').length,
    errorRoutes: results.filter(r => r.status === 'error').length,
    consoleErrorCount: allConsoleErrors.length,
    pageErrorCount: allPageErrors.length,
    failedRequestCount: allFailedRequests.length,
    overflowRoutes: overflowRoutes.length,
    overflowMultiWidth: overflowMulti.length,
    axeRouteCount: axeViolations.length,
    axeTotalViolations: axeViolations.reduce((s, r) => s + r.violations.length, 0),
    internalLinksChecked: linkArr.length,
    brokenLinks: linkResults.length,
  };

  const output = {
    summary,
    consoleErrors: allConsoleErrors.slice(0, 50),
    pageErrors: allPageErrors.slice(0, 30),
    failedRequests: allFailedRequests.slice(0, 30),
    overflow: overflowRoutes.slice(0, 30),
    overflowMultiWidth: overflowMulti.slice(0, 30),
    axeViolations: axeViolations.slice(0, 40),
    brokenLinks: linkResults.slice(0, 40),
    errors: results.filter(r => r.status === 'error').slice(0, 20),
  };

  process.stdout.write(JSON.stringify(output, null, 2) + '\n');
}

main().catch(e => { process.stderr.write('FATAL: ' + e.message + '\n'); process.exit(1); });

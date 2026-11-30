// Post-deploy health probe. Usage: node scripts/health-probe.mjs <origin-or-base-url>
// Sends a real User-Agent; Cloudflare's edge rejects bare script UAs.
const base = new URL(process.argv[2] || 'https://gwillchijioke-tech-astro.pages.dev');
const prefix = base.pathname === '/' ? '' : base.pathname.replace(/\/$/, '');
const headers = { 'User-Agent': 'GWillTech-HealthProbe/1.0' };

const paths = ['/', '/search-index.json', '/robots.txt', '/sw.js'];
let failures = 0;

for (const path of paths) {
  const url = base.origin + prefix + path;
  try {
    const response = await fetch(url, { headers, redirect: 'follow' });
    const body = await response.text();
    const ok = response.status === 200 && body.length > 0;
    console.log(`${ok ? 'OK' : 'FAIL'} ${response.status} ${url} (${body.length} bytes)`);
    if (!ok) failures++;
  } catch (error) {
    console.log(`FAIL ${url} ${error instanceof Error ? error.message : String(error)}`);
    failures++;
  }
}

if (failures) {
  console.error(`health-probe: ${failures} failed check(s)`);
  process.exit(1);
}
console.log('health-probe: all checks passed');

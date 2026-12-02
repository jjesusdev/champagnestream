const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, 'recon-output');
fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.join(OUT_DIR, 'bundles'), { recursive: true });

const TARGET = 'https://watched.cx';
const PAGES = [
  '/',
  '/home',
  '/movies',
  '/shows',
  '/anime',
  '/live-tv',
  '/search',
  '/settings',
  '/profile',
];

async function run() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({
    recordHar: { path: path.join(OUT_DIR, 'watched.har'), omitContent: false },
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
    timezoneId: 'America/Argentina/Buenos_Aires',
  });

  const page = await context.newPage();
  const networkLog = [];
  const consoleLog = [];
  const wsConnections = [];
  const graphqlOps = [];

  page.on('request', req => {
    networkLog.push({
      url: req.url(),
      method: req.method(),
      headers: req.headers(),
      postData: req.postData(),
      resourceType: req.resourceType(),
      timestamp: Date.now(),
    });
  });

  page.on('response', async res => {
    const req = res.request();
    const entry = networkLog.find(n => n.url === req.url() && !n.response);
    if (entry) {
      entry.response = {
        status: res.status(),
        headers: res.headers(),
        contentType: res.headers()['content-type'] || '',
        size: parseInt(res.headers()['content-length'] || '0', 10),
      };
      if (res.url().includes('/api/') || res.url().includes('/graphql') || res.url().includes('/trpc')) {
        try { entry.body = await res.json(); } catch { entry.body = await res.text().catch(() => ''); }
      }
    }
    if (res.url().includes('/graphql') || req.postData()?.includes('query') || req.postData()?.includes('mutation')) {
      try {
        const vars = req.postData() ? JSON.parse(req.postData()) : {};
        const respBody = await res.json().catch(() => null);
        graphqlOps.push({ url: res.url(), query: vars.query, variables: vars.variables, response: respBody });
      } catch {}
    }
  });

  page.on('console', msg => {
    consoleLog.push({ type: msg.type(), text: msg.text(), location: msg.location() });
  });

  page.on('websocket', ws => {
    wsConnections.push({ url: ws.url() });
    ws.on('framesent', f => wsConnections.push({ type: 'sent', payload: f.payload }));
    ws.on('framereceived', f => wsConnections.push({ type: 'received', payload: f.payload }));
  });

  console.log('\n=== MANUAL LOGIN REQUIRED ===');
  console.log('Log in in the browser window, then create file: touch /tmp/recon-ready');
  await page.goto(TARGET);
  // Wait for signal file
  while (!fs.existsSync('/tmp/recon-ready')) {
    await new Promise(r => setTimeout(r, 1000));
  }
  fs.unlinkSync('/tmp/recon-ready');

  await context.storageState({ path: path.join(OUT_DIR, 'auth-state.json') });
  console.log('Auth state saved.');

  for (const p of PAGES) {
    console.log(`\n--- Crawling ${p} ---`);
    try {
      await page.goto(`${TARGET}${p}`, { waitUntil: 'domcontentloaded', timeout: 90000 });
      await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});
      await page.waitForTimeout(3000);
    } catch (e) {
      console.log(`  Failed to load ${p}:`, e.message);
    }
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.scrollBy(0, document.body.scrollHeight));
      await page.waitForTimeout(1500);
    }
    await page.locator('button:has-text("more"), button:has-text("More"), [role="button"]:has-text("Load")').click({ timeout: 2000 }).catch(() => {});
  }

  try {
    const introspection = await page.request.post(`${TARGET}/graphql`, {
      data: { query: '{ __schema { types { name kind fields { name type { name kind ofType } } } } }' },
      headers: { 'content-type': 'application/json' },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'graphql-schema.json'), await introspection.text());
  } catch {}

  console.log('\n=== PLAYER/IPTV TEST ===');
  console.log('Navigate to a movie/show and play it. Then go to Live TV and open a channel.');
  console.log('Create file when done: touch /tmp/recon-ready');
  while (!fs.existsSync('/tmp/recon-ready')) {
    await new Promise(r => setTimeout(r, 1000));
  }
  fs.unlinkSync('/tmp/recon-ready');

  fs.writeFileSync(path.join(OUT_DIR, 'network.json'), JSON.stringify(networkLog, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'console.json'), JSON.stringify(consoleLog, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'websockets.json'), JSON.stringify(wsConnections, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'graphql-ops.json'), JSON.stringify(graphqlOps, null, 2));

  const scripts = await page.evaluate(() => Array.from(document.querySelectorAll('script[src]')).map(s => s.src));
  const styles = await page.evaluate(() => Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(l => l.href));
  fs.writeFileSync(path.join(OUT_DIR, 'bundles.json'), JSON.stringify({ scripts, styles }, null, 2));

  for (const url of scripts) {
    if (url.includes('_next/static/chunks/') && (url.includes('main') || url.includes('app/') || url.includes('player') || url.includes('live') || url.includes('iptv') || url.includes('channel') || url.includes('video') || url.includes('hls') || url.includes('shaka'))) {
      try {
        const resp = await page.request.get(url);
        const fname = url.split('/').pop().split('?')[0];
        fs.writeFileSync(path.join(OUT_DIR, 'bundles', fname), await resp.text());
        console.log(`  Downloaded: ${fname}`);
      } catch (e) {
        console.log(`  Failed: ${url}`, e.message);
      }
    }
  }

  await browser.close();
  console.log('\n✅ Recon complete. Output in:', OUT_DIR);
}

run().catch(console.error);
# Watched.cx — Recon Workflow & Spec Reconstruction

## Target Analysis (Initial)

- **Frontend**: Next.js 14 (App Router) — served from `m.voltality.xyz` CDN
- **Assets**: CSS chunks + JS chunks (webpack), fonts self-hosted
- **Analytics/Tracking**: `/_r/script.js?siteId=6a1d52bedba6` (likely Plausible/Umami)
- **Theme**: `#ff4a55` red accent
- **Stale-build reload**: Client-side chunk integrity checker (auto-reload on 404)

---

## Recon Pipeline

### Phase 1: Automated Crawl + Network Capture (Playwright)

Run this script — it produces a complete HAR + JSON spec:

```bash
# Install deps
npm init -y && npm i playwright @playwright/test
npx playwright install chromium

# Run recon
node recon.js
```

**recon.js** — saves to `./recon-output/`:

```javascript
// recon.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, 'recon-output');
fs.mkdirSync(OUT_DIR, { recursive: true });

const TARGET = 'https://watched.cx';
const PAGES = [
  '/',           // home (redirects to /home)
  '/home',
  '/movies',
  '/shows',
  '/anime',
  '/live-tv',    // IPTV section
  '/search',
  '/settings',
  '/profile',
];

async function run() {
  const browser = await chromium.launch({ headless: false }); // visible for auth
  const context = await browser.newContext({
    recordHar: { path: path.join(OUT_DIR, 'watched.har'), omitContent: false },
    viewport: { width: 1920, height: 1080 },
    locale: 'en-US',
    timezoneId: 'America/Argentina/Buenos_Aires',
  });

  // Inject console/network listeners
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
        size: (res.headers()['content-length'] || 0) | 0,
      };
      // Capture response bodies for API calls
      if (res.url().includes('/api/') || res.url().includes('/graphql') || res.url().includes('/trpc')) {
        try { entry.body = await res.json(); } catch { entry.body = await res.text().catch(() => ''); }
      }
    }
    // Detect GraphQL
    if (res.url().includes('/graphql') || req.postData()?.includes('query') || req.postData()?.includes('mutation')) {
      try {
        const vars = req.postData() ? JSON.parse(req.postData()) : {};
        graphqlOps.push({ url: res.url(), query: vars.query, variables: vars.variables, response: await res.json().catch(() => null) });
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

  // --- Login flow (manual pause) ---
  console.log('\n=== MANUAL LOGIN REQUIRED ===');
  console.log('Log in in the browser window, then press ENTER here...');
  await page.goto(TARGET);
  await new Promise(r => process.stdin.once('data', r));

  // Save auth state
  await context.storageState({ path: path.join(OUT_DIR, 'auth-state.json') });
  console.log('Auth state saved.');

  // --- Crawl all pages ---
  for (const p of PAGES) {
    console.log(`\n--- Crawling ${p} ---`);
    await page.goto(`${TARGET}${p}`, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(3000); // let lazy loads fire
    // Scroll to trigger infinite scroll
    for (let i = 0; i < 5; i++) {
      await page.evaluate(() => window.scrollBy(0, document.body.scrollHeight));
      await page.waitForTimeout(1500);
    }
    // Click any visible "load more" buttons
    await page.locator('button:has-text("more"), button:has-text("More"), [role="button"]:has-text("Load")').click({ timeout: 2000 }).catch(() => {});
  }

  // --- Deep API discovery ---
  // Try common GraphQL introspection
  try {
    const introspection = await page.request.post(`${TARGET}/graphql`, {
      data: { query: '{ __schema { types { name kind fields { name type { name kind ofType } } } } }' },
      headers: { 'content-type': 'application/json' },
    });
    fs.writeFileSync(path.join(OUT_DIR, 'graphql-schema.json'), await introspection.text());
  } catch {}

  // --- Player / IPTV flow ---
  console.log('\n=== PLAYER/IPTV TEST ===');
  console.log('Navigate to a movie/show and play it. Then go to Live TV and open a channel. Press ENTER when done...');
  await new Promise(r => process.stdin.once('data', r));

  // --- Dump all ---
  fs.writeFileSync(path.join(OUT_DIR, 'network.json'), JSON.stringify(networkLog, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'console.json'), JSON.stringify(consoleLog, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'websockets.json'), JSON.stringify(wsConnections, null, 2));
  fs.writeFileSync(path.join(OUT_DIR, 'graphql-ops.json'), JSON.stringify(graphqlOps, null, 2));

  // --- Bundle analysis ---
  const scripts = await page.evaluate(() => Array.from(document.querySelectorAll('script[src]')).map(s => s.src));
  const styles = await page.evaluate(() => Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(l => l.href));
  fs.writeFileSync(path.join(OUT_DIR, 'bundles.json'), JSON.stringify({ scripts, styles }, null, 2));

  // Download & deobfuscate key bundles
  for (const url of scripts) {
    if (url.includes('_next/static/chunks/') && (url.includes('main') || url.includes('app/') || url.includes('player'))) {
      try {
        const resp = await page.request.get(url);
        const fname = url.split('/').pop().split('?')[0];
        fs.writeFileSync(path.join(OUT_DIR, 'bundles', fname), await resp.text());
      } catch {}
    }
  }

  await browser.close();
  console.log('\n✅ Recon complete. Output in:', OUT_DIR);
}

run().catch(console.error);
```

---

### Phase 2: Bundle Deobfuscation & Source Map Recovery

```bash
# In recon-output/bundles/
# Look for .map files or use source-map-explorer
npm i -g source-map-explorer
source-map-explorer main-app-*.js --html bundle-report.html
```

If no source maps: use `webpack-bundle-analyzer` on chunk manifest or manual deobfuscation with `de4js` / `prettier` / `ast-explorer`.

Key chunks to analyze:
- `main-app-*.js` — app bootstrap, routing, auth
- `app/(app)/layout-*.js` — main layout, providers
- Chunks with `player`, `hls`, `shaka`, `video` — player logic
- Chunks with `live`, `iptv`, `channel` — IPTV logic

---

### Phase 3: API Schema Reconstruction

From `network.json` + `graphql-ops.json`:

1. **REST endpoints** — group by path prefix, document params/responses
2. **GraphQL** — merge all operations, build full schema
3. **WebSocket** — document message formats (EPG updates, chat, presence)
4. **Auth flow** — tokens (JWT?), refresh, storage (localStorage/cookies)

Output: `openapi.yaml` + `graphql-schema.graphql`

---

### Phase 4: Player & IPTV Deep Dive

From captured player sessions:

| Component | What to Extract |
|-----------|-----------------|
| **HLS/DASH** | Manifest URLs, key rotation, DRM (Widevine/FairPlay?), quality ladder |
| **Subtitles** | Format (VTT/SRT/ASS), loading mechanism, language switching |
| **Multi-audio** | Track selection API |
| **IPTV M3U** | Parser logic, group-title handling, tvg-id mapping |
| **EPG** | xmltv source, update interval, catch-up/timeshift API |
| **Xtream Codes** | If used: login, get_live_categories, get_live_streams, get_short_epg |

Check for: `hls.js`, `shaka-player`, `video.js`, `mux.js`, custom wrapper.

---

### Phase 5: Content Pipeline

Watched.cx **does not host content** — it aggregates:

1. **Metadata** — TMDB/TVDB/ANIDB APIs (posters, synopsis, cast, ratings)
2. **Stream sources** — Stremio addons, Debrid (Real-Debrid, AllDebrid, Premiumize), direct embeds, torrent-to-stream
3. **IPTV** — M3U/Xtream from user or bundled sources

Recon must capture:
- Addon manifest URLs (`/manifest.json`)
- Debrid auth flow
- Source selection UI logic
- Stream resolution → playable URL pipeline

---

## Deliverables You'll Get

```
recon-output/
├── watched.har                    # Full HAR (import in Chrome DevTools)
├── auth-state.json                # Cookies + localStorage for replay
├── network.json                   # All requests/responses (structured)
├── console.json                   # Console logs, errors, React devtools
├── websockets.json                # WS connections + frames
├── graphql-ops.json               # All GraphQL queries/mutations
├── graphql-schema.json            # Introspection (if allowed)
├── bundles.json                   # Script/stylesheet URLs
├── bundles/                       # Downloaded JS chunks
│   ├── main-app-*.js
│   ├── app-(app)-layout-*.js
│   └── ...
├── bundle-report.html             # Source map analysis (if maps exist)
├── openapi.yaml                   # Reconstructed REST API
├── graphql-schema.graphql         # Full GraphQL schema
├── player-analysis.md             # Player/IPTV implementation notes
├── content-pipeline.md            # Source aggregation flow
└── SPEC.md                        # Final technical spec for rebuild
```

---

## Next Steps (After You Run Recon)

1. **Run the script** — do the manual login + player/IPTV test
2. **Send me the `recon-output/` folder** (zip it, or push to a private repo)
3. **I'll produce** `SPEC.md` — complete architecture, data models, API contracts, player pipeline, IPTV stack
4. **Then we build** — monorepo, Next.js + FastAPI/Go, player wrapper, IPTV engine, admin panel

---

## Quick Test Before Full Run

```bash
# Test connectivity + basic auth flow
node -e "
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: false });
  const p = await b.newPage();
  await p.goto('https://watched.cx/home');
  console.log('Title:', await p.title());
  console.log('URL:', p.url());
  await p.waitForTimeout(5000);
  await b.close();
})();
"
```

---

**Ready when you are.** Run `node recon.js`, follow prompts, zip `recon-output/`, send it over. I'll turn it into a buildable spec.
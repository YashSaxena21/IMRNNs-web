/* Rebuild the 1200x630 raster sharing card. */
const { chromium } = require('@playwright/test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
(async () => {
  const root = path.resolve(__dirname, '..');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(path.join(root, 'index.html')).href);
  await page.setContent(`<!doctype html><html><head>
    <base href="${pathToFileURL(root + '/').href}">
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;600;700&display=swap" rel="stylesheet">
    <style>
      * { box-sizing: border-box; } body { margin:0; background:#0a0e1a; color:#e8edf5; font-family:'DM Sans',sans-serif; }
      .card { width:1200px;height:630px;padding:54px 64px;position:relative;background:radial-gradient(ellipse at 95% 25%,#26224c 0%,transparent 60%); }
      .top { display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #2d3548;padding-bottom:23px;color:#b6c9ed;font-size:15px;letter-spacing:.14em;text-transform:uppercase; }
      .top span { font-size:13px;letter-spacing:.08em; color:#a78bfa; }
      .content { display:flex;align-items:center;justify-content:space-between;gap:50px;padding-top:27px; }
      h1 { font:700 76px 'Playfair Display',Georgia,serif;margin:0 0 12px;letter-spacing:-3px; }
      h2 { width:740px;font:700 35px/1.3 'Playfair Display',Georgia,serif;margin:0;letter-spacing:-.5px; }
      h2 em { color:#93baff;font-style:normal; }
      img { width:208px;height:208px;padding:14px;background:white;border-radius:24px; }
      .bottom { position:absolute;bottom:44px;left:64px;right:64px;border-top:1px solid #2d3548;padding-top:23px;font-size:15px;display:flex;justify-content:space-between;gap:30px;color:#cbd5e1; }
      .bottom span:last-child { color:#93baff;white-space:nowrap; }
    </style></head><body><div class="card"><div class="top">Findings of EACL 2026 <span>Open-source research · Code and models</span></div><div class="content"><div><h1>IMRNNs</h1><h2>An Efficient Method for <em>Interpretable Dense Retrieval</em> via Embedding Modulation</h2></div><img src="assets/imrnns-given-icon-tight.png" alt="IMRNNs logo"></div><div class="bottom"><span>Yash Saxena · Ankur Padia · Kalpa Gunaratna · Manas Gaur</span><span>Paper / Code / Models</span></div></div></body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('img').evaluate(img => img.decode());
  await page.screenshot({ path: path.join(root, 'assets/og-card.png') });
  await browser.close();
})().catch(error => { console.error(error); process.exit(1); });

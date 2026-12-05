/* Progressive enhancement: all content and examples work as a static document. */
const root = document.documentElement;
const colorQuery = window.matchMedia('(prefers-color-scheme: dark)');
const themeToggle = document.getElementById('theme-toggle');
let explicitTheme = root.dataset.theme || null;

function currentTheme() {
  return explicitTheme || (colorQuery.matches ? 'dark' : 'light');
}
function syncTheme() {
  if (explicitTheme) root.dataset.theme = explicitTheme;
  else delete root.dataset.theme;
  const dark = currentTheme() === 'dark';
  themeToggle.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  document.getElementById('theme-symbol').innerHTML = dark
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/></svg>';
  document.querySelector('meta[name="theme-color"]').content = dark ? '#0a0e1a' : '#fafbfd';
  window.dispatchEvent(new Event('themechange'));
}
themeToggle.hidden = false;
syncTheme();
themeToggle.addEventListener('click', () => {
  explicitTheme = currentTheme() === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('theme', explicitTheme); } catch (_) { /* Use session preference. */ }
  syncTheme();
});
colorQuery.addEventListener('change', syncTheme);
window.addEventListener('storage', event => {
  if (event.key === 'theme' || event.key === null) {
    explicitTheme = event.newValue === 'dark' || event.newValue === 'light' ? event.newValue : null;
    syncTheme();
  }
});

/* Accessible tabs; without JavaScript every panel remains visible. */
const tabs = Array.from(document.querySelectorAll('.tab'));
const panels = Array.from(document.querySelectorAll('.tab-panel'));
const tabNav = document.getElementById('usage-tabs');
function activateTab(nextTab) {
  tabs.forEach(tab => {
    const active = tab === nextTab;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
    tab.tabIndex = active ? 0 : -1;
  });
  panels.forEach(panel => { panel.hidden = panel.id !== nextTab.dataset.tab; });
}
if (tabs.length) {
  tabNav.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', tab.dataset.tab);
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].tabIndex = 0;
    tab.addEventListener('click', () => activateTab(tab));
    tab.addEventListener('keydown', event => {
      let nextIndex;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      if (event.key === 'Home') nextIndex = 0;
      if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex === undefined) return;
      event.preventDefault();
      tabs[nextIndex].focus();
      activateTab(tabs[nextIndex]);
    });
  });
  activateTab(tabs[0]);
  tabNav.hidden = false;
  tabNav.parentElement.classList.add('tabs-ready');
}

/* Copy controls include a polite status announcement and a legacy fallback. */
document.querySelectorAll('[data-copy-target]').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', async () => {
    const target = document.getElementById(button.dataset.copyTarget);
    if (!target) return;
    const original = button.textContent;
    const status = document.getElementById('copy-status');
    let temp;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(target.textContent);
      } else {
        temp = document.createElement('textarea');
        temp.value = target.textContent;
        temp.setAttribute('aria-label', 'Code to copy');
        temp.style.cssText = 'position:fixed;left:-10000px;top:0';
        document.body.appendChild(temp);
        temp.select();
        if (!document.execCommand('copy')) throw new Error('Copy unavailable');
      }
      button.textContent = 'Copied';
      status.textContent = `${button.getAttribute('aria-label') || original}: copied to clipboard.`;
    } catch (_) {
      button.textContent = 'Select code';
      status.textContent = 'Copy unavailable. Select the code and copy it manually.';
    } finally {
      if (temp) temp.remove();
      button.focus({ preventScroll: true });
    }
    window.setTimeout(() => { button.textContent = original; }, 1800);
  });
});

/* Only off-screen sections are opted into reveal effects, after observation works. */
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.remove('reveal-pending');
      revealObserver.unobserve(entry.target);
    }
  }), { threshold: 0, rootMargin: '0px 0px 40px 0px' });
  document.querySelectorAll('.reveal').forEach(section => {
    revealObserver.observe(section);
    if (section.getBoundingClientRect().top > window.innerHeight) section.classList.add('reveal-pending');
  });
}

/* Four hand-positioned stages, inspired by Figure 1, using the shared SciFact example. */
class EmbeddingViz {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext('2d');
    this.dpr    = Math.min(window.devicePixelRatio || 1, 2);
    this.isPlaying = false;
    this.uiIdx = 0;

    this.syncColors();

    // ── Stage data (normalised coords 0–1, origin top-left) ──
    this.stages = [
      { // 0: Static - raw retriever embeddings
        q:  { x: 0.23, y: 0.50 },
        d1: { x: 0.64, y: 0.21 },   // relevant
        d2: { x: 0.70, y: 0.53 },   // support
        d3: { x: 0.72, y: 0.83 },   // irrelevant
        lineStyle: 'neutral',
        vectorAlpha: 0,
        tokensAlpha: 0,
        label: 'Static Embedding Space',
        pill:  'Step 1 / 4',
        title: 'Project frozen embeddings',
        desc:  'The base encoder produces query and document vectors. The learned projector maps them into the adapter’s working space.',
      },
      { // 1: Query → Doc
        q:  { x: 0.23, y: 0.50 },
        d1: { x: 0.52, y: 0.27 },
        d2: { x: 0.58, y: 0.50 },
        d3: { x: 0.82, y: 0.86 },
        lineStyle: 'active',
        vectorAlpha: 0,
        tokensAlpha: 0,
        label: 'Query → Document Modulation',
        pill:  'Step 2 / 4',
        title: 'The query adapter modulates documents',
        desc:  'A learned query-conditioned transform adjusts D1, D2, and D3. Their illustrated positions indicate semantic alignment, not measured similarities.',
      },
      { // 2: Doc → Query
        q:  { x: 0.38, y: 0.42 },
        d1: { x: 0.52, y: 0.27 },
        d2: { x: 0.58, y: 0.50 },
        d3: { x: 0.82, y: 0.86 },
        lineStyle: 'active',
        vectorAlpha: 1,
        tokensAlpha: 0,
        label: 'Document → Query Refinement',
        pill:  'Step 3 / 4',
        title: 'The document adapter refines the query',
        desc:  'Feedback from the candidate documents is aggregated to adjust the query vector before the final cosine scores are computed.',
      },
      { // 3: Final modulated space
        q:  { x: 0.44, y: 0.40 },
        d1: { x: 0.55, y: 0.25 },
        d2: { x: 0.61, y: 0.48 },
        d3: { x: 0.87, y: 0.89 },
        lineStyle: 'final',
        vectorAlpha: 1,
        tokensAlpha: 1,
        label: 'Modulated Embedding Space',
        pill:  'Step 4 / 4',
        title: 'Score and inspect the vector changes',
        desc:  'Cosine scores order the candidates. Exact modulation vectors can be back-projected to approximate vocabulary concepts such as access and citation. Labels here are schematic.',
      },
    ];

    this.W = 0;
    this.H = 0;

    this.fromIdx    = 0;
    this.toIdx      = 0;
    this.t          = 1;           // transition progress 0→1
    this.holdTimer  = 0;
    this.HOLD_MS    = 3000;        // ms to hold each stage
    this.TRANS_MS   = 750;         // ms for smooth transition
    this.lastTS     = 0;
    this.raf        = null;

    this.stagePill  = document.getElementById('stage-pill');
    this.stageTitle = document.getElementById('stage-title');
    this.stageDesc  = document.getElementById('stage-description');

    this._updateUI(0);
    this.resize();
    this.draw();
  }

  syncColors() {
    const style = getComputedStyle(document.documentElement);
    const dark = style.colorScheme === 'dark';
    this.C = {
      amber: dark ? '#fbbf24' : '#996200',
      teal: style.getPropertyValue('--violet').trim(),
      blue: style.getPropertyValue('--accent').trim(),
      rose: dark ? '#9ba8c0' : '#65758d',
      text: style.getPropertyValue('--text').trim(),
      muted: style.getPropertyValue('--muted').trim(),
      grid: dark ? 'rgba(200,215,255,0.045)' : 'rgba(40,60,100,0.055)',
      bg0: style.getPropertyValue('--surface').trim(),
      bg1: style.getPropertyValue('--tinted').trim(),
    };
  }

  goTo(idx) {
    this.stop();
    this.fromIdx = this.toIdx = (idx + this.stages.length) % this.stages.length;
    this.t = 1;
    this.holdTimer = 0;
    this._updateUI(this.toIdx);
    this.draw();
  }

  resize() {
    const w = this.canvas.parentElement.clientWidth || 460;
    const h = Math.max(245, Math.min(330, Math.round(w * 0.49)));
    this.W  = w;
    this.H  = h;
    this.canvas.width  = w * this.dpr;
    this.canvas.height = h * this.dpr;
    this.canvas.style.width  = w + 'px';
    this.canvas.style.height = h + 'px';
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
    this.draw();
  }

  // Normalised → screen pixels (with padding)
  px(nx) { const padding = this.W < 400 ? 24 : 52; return padding + nx * (this.W - padding * 2); }
  py(ny) { return 40 + ny * (this.H - 80);  }

  // Ease in-out cubic
  ease(t) { return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }

  lerp(a, b, t) { return a + (b - a) * this.ease(Math.min(1, Math.max(0, t))); }

  lerpPt(p, q, t) { return { x: this.lerp(p.x, q.x, t), y: this.lerp(p.y, q.y, t) }; }

  _hexToRgb(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return [r, g, b];
  }

  _updateUI(idx) {
    const s = this.stages[idx];
    this.uiIdx = idx;
    if (this.stagePill)  this.stagePill.textContent  = s.pill;
    if (this.stageTitle) this.stageTitle.textContent  = s.title;
    if (this.stageDesc)  this.stageDesc.textContent   = s.desc;
  }

  updateUiForFrame() {
    const frameIdx = this.t < 0.58 ? this.fromIdx : this.toIdx;
    if (frameIdx !== this.uiIdx) this._updateUI(frameIdx);
  }

  /* ─── Drawing primitives ─── */

  drawBg() {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(this.W * 0.5, this.H * 0.45, 0, this.W * 0.5, this.H * 0.5, this.W * 0.72);
    g.addColorStop(0,   this.C.bg1);
    g.addColorStop(1,   this.C.bg0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
  }

  drawGrid() {
    const ctx = this.ctx;
    ctx.strokeStyle = this.C.grid;
    ctx.lineWidth   = 1;
    for (let xi = 0; xi <= this.W; xi += 44) {
      ctx.beginPath(); ctx.moveTo(xi, 0); ctx.lineTo(xi, this.H); ctx.stroke();
    }
    for (let yi = 0; yi <= this.H; yi += 44) {
      ctx.beginPath(); ctx.moveTo(0, yi); ctx.lineTo(this.W, yi); ctx.stroke();
    }
  }

  drawGlow(x, y, r, hex, strength = 0.22) {
    const [ri, gi, bi] = this._hexToRgb(hex);
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r * 4.5);
    g.addColorStop(0,   `rgba(${ri},${gi},${bi},${strength})`);
    g.addColorStop(0.4, `rgba(${ri},${gi},${bi},${strength * 0.5})`);
    g.addColorStop(1,   `rgba(${ri},${gi},${bi},0)`);
    this.ctx.fillStyle = g;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r * 4.5, 0, Math.PI * 2);
    this.ctx.fill();
  }

  drawDot(x, y, r, hex, label, alpha) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = alpha;

    this.drawGlow(x, y, r, hex, 0.2);

    // Main fill
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Specular
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath();
    ctx.arc(x - r * 0.22, y - r * 0.3, r * 0.38, 0, Math.PI * 2);
    ctx.fill();

    // Label above
    if (label) {
      ctx.fillStyle = this.C.text;
      ctx.font      = `600 10.5px "DM Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(label, x, y - r - 5);
    }

    ctx.restore();
  }

  drawLine(x1, y1, x2, y2, hex, alpha, width = 1.4) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.strokeStyle  = hex;
    ctx.lineWidth    = width;
    ctx.lineCap      = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  drawArrow(x1, y1, x2, y2, hex, alpha) {
    if (alpha < 0.01) return;
    const ctx   = this.ctx;
    const angle = Math.atan2(y2 - y1, x2 - x1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = hex;
    ctx.fillStyle   = hex;
    ctx.lineWidth   = 2.2;
    ctx.lineCap     = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    // Arrowhead
    ctx.translate(x2, y2);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-8, -3.5);
    ctx.lineTo(-8,  3.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  drawToken(text, x, y, positive, alpha) {
    if (alpha < 0.02) return;
    const ctx    = this.ctx;
    const color  = positive ? this.C.teal  : this.C.rose;
    const bgRGB = this._hexToRgb(color).join(',');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `600 9.5px "DM Sans", sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width + 14;
    const th = 17;
    const rx = x - tw / 2, ry = y - th / 2;
    // Pill bg
    ctx.fillStyle   = `rgba(${bgRGB},0.14)`;
    ctx.strokeStyle = `rgba(${bgRGB},0.35)`;
    ctx.lineWidth   = 1;
    ctx.beginPath();
    ctx.roundRect(rx, ry, tw, th, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  drawStageLabel(label, alpha) {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha  = alpha;
    ctx.fillStyle    = this.C.muted;
    ctx.font         = `500 10px "DM Sans", sans-serif`;
    ctx.textAlign    = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, this.W / 2, this.H - 10);
    ctx.restore();
  }

  draw() {
    this.updateUiForFrame();

    const T    = this.t;
    const from = this.stages[this.fromIdx];
    const to   = this.stages[this.toIdx];

    // Interpolate positions
    const qp  = this.lerpPt(from.q,  to.q,  T);
    const d1p = this.lerpPt(from.d1, to.d1, T);
    const d2p = this.lerpPt(from.d2, to.d2, T);
    const d3p = this.lerpPt(from.d3, to.d3, T);

    const q  = { x: this.px(qp.x),  y: this.py(qp.y)  };
    const d1 = { x: this.px(d1p.x), y: this.py(d1p.y) };
    const d2 = { x: this.px(d2p.x), y: this.py(d2p.y) };
    const d3 = { x: this.px(d3p.x), y: this.py(d3p.y) };

    const vecAlpha  = this.lerp(from.vectorAlpha,  to.vectorAlpha, T);
    const tokAlpha  = this.lerp(from.tokensAlpha,  to.tokensAlpha, T);
    const stg       = this.uiIdx;

    // Line colours by stage
    const neutral   = 'rgba(160,190,220,0.28)';
    const lClrRel   = stg >= 1 ? this.C.teal  : neutral;
    const lClrSup   = stg >= 1 ? this.C.blue  : neutral;
    const lClrIrr   = stg >= 1 ? this.C.rose  : neutral;
    const lAlpha    = 0.55;
    const lAlphaIrr = stg >= 3 ? 0.22 : lAlpha;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.W, this.H);

    this.drawBg();
    this.drawGrid();

    // Connection lines
    this.drawLine(q.x, q.y, d1.x, d1.y, lClrRel, lAlpha);
    this.drawLine(q.x, q.y, d2.x, d2.y, lClrSup, lAlpha * 0.8);
    this.drawLine(q.x, q.y, d3.x, d3.y, lClrIrr, lAlphaIrr);

    // Modulation vector arrow (query shift direction, visible from stage 2)
    if (vecAlpha > 0.01) {
      const ax1 = q.x - 34, ay1 = q.y + 24;
      const ax2 = q.x - 18, ay2 = q.y + 10;
      this.drawArrow(ax1, ay1, ax2, ay2, this.C.teal, vecAlpha * 0.75);
    }


    this.drawDot(d3.x, d3.y, 7,   this.C.rose,  'D3', stg >= 3 ? 0.42 : 0.82);
    this.drawDot(d2.x, d2.y, 7,   this.C.blue,  'D2', 0.82);
    this.drawDot(d1.x, d1.y, 8.5, this.C.teal,  'D1', 0.92);
    this.drawDot(q.x,  q.y,  11,  this.C.amber, 'Q',  1.0);

    if (tokAlpha > 0.01) {
      this.drawToken('access', d1.x - 24, d1.y - 36, true, tokAlpha);
      this.drawToken('citation', d1.x + 18, d1.y + 28, true, tokAlpha);
      this.drawToken('peer review', Math.min(this.W - 45, d3.x - 12), d3.y - 35, false, tokAlpha * 0.8);
    }

    this.drawStageLabel(this.stages[this.uiIdx].label, 0.8);
  }

  /* ─── Main render loop ─── */
  render(ts) {
    const dt = Math.min(ts - this.lastTS, 100);
    this.lastTS = ts;

    // Advance hold timer once transition done
    if (this.t >= 1) {
      this.holdTimer += dt;
      if (this.holdTimer >= this.HOLD_MS) {
        this.holdTimer = 0;
        this.fromIdx   = this.toIdx;
        this.toIdx     = (this.toIdx + 1) % this.stages.length;
        this.t         = 0;
      }
    } else {
      this.t = Math.min(1, this.t + dt / this.TRANS_MS);
    }

    this.draw();
    this.raf = requestAnimationFrame(this.render.bind(this));
  }

  start() {
    if (this.isPlaying) return;
    this.isPlaying = true;
    this.lastTS = performance.now();
    this.raf    = requestAnimationFrame(this.render.bind(this));
  }

  stop() {
    this.isPlaying = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.draw();
  }
}

/* Stop rendering outside the viewport or in a background tab. Manual navigation pauses motion. */
const canvas = document.getElementById('embedding-canvas');
if (canvas && canvas.getContext('2d')) {
  const viz = new EmbeddingViz(canvas);
  const controls = document.getElementById('viz-controls');
  const toggle = document.getElementById('viz-toggle');
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let wantsMotion = !motionQuery.matches;
  let inView = false;
  controls.hidden = false;

  const syncPlayback = () => {
    const shouldRender = wantsMotion && inView && !document.hidden;
    if (shouldRender) viz.start();
    else if (viz.isPlaying) viz.stop();
    toggle.textContent = wantsMotion ? 'Pause motion' : 'Play motion';
    toggle.setAttribute('aria-pressed', String(wantsMotion));
    canvas.dataset.rendering = String(viz.isPlaying);
  };
  toggle.addEventListener('click', () => { wantsMotion = !wantsMotion; syncPlayback(); });
  const step = direction => {
    wantsMotion = false;
    viz.goTo(viz.uiIdx + direction);
    syncPlayback();
    document.getElementById('copy-status').textContent = `${viz.stages[viz.uiIdx].pill}: ${viz.stages[viz.uiIdx].title}`;
  };
  document.getElementById('viz-prev').addEventListener('click', () => step(-1));
  document.getElementById('viz-next').addEventListener('click', () => step(1));
  motionQuery.addEventListener('change', event => {
    wantsMotion = !event.matches;
    syncPlayback();
  });
  if ('IntersectionObserver' in window) {
    const visibilityObserver = new IntersectionObserver(entries => {
      inView = entries[0].isIntersecting;
      syncPlayback();
    }, { threshold: 0 });
    visibilityObserver.observe(canvas);
  } else {
    inView = true;
  }
  document.addEventListener('visibilitychange', syncPlayback);
  window.addEventListener('themechange', () => { viz.syncColors(); viz.draw(); });
  if ('ResizeObserver' in window) {
    const resizeObserver = new ResizeObserver(() => viz.resize());
    resizeObserver.observe(canvas.parentElement);
  } else {
    window.addEventListener('resize', () => viz.resize());
  }
  syncPlayback();
}

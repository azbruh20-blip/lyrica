const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const OVERLAY = new URLSearchParams(location.search).has('overlay');

const FONTS = {
  'SF Pro': '-apple-system,"SF Pro Display","Segoe UI Variable Display","Segoe UI",sans-serif',
  'SF Pro Rounded': '"SF Pro Rounded",ui-rounded,-apple-system,"Segoe UI Variable Display",sans-serif',
  'New York': '"New York",ui-serif,Georgia,"Times New Roman",serif',
  'SF Mono': 'ui-monospace,"SF Mono",Menlo,Consolas,monospace',
  'Avenir Next': '"Avenir Next",Avenir,"Segoe UI",sans-serif',
  'Futura': 'Futura,"Century Gothic",sans-serif',
  'Didot': 'Didot,"Bodoni 72","Bodoni MT",serif',
  'Helvetica Neue': '"Helvetica Neue",Helvetica,Arial,sans-serif'
};

const BG_THEMES = {
  album: { name: 'Album', swatch: 'linear-gradient(135deg,#ec4899,#38bdf8,#f59e0b)', pal: null },
  style: { name: 'Style', swatch: 'linear-gradient(135deg,#8b5cf6,#6366f1)', pal: null },
  aurora: { name: 'Aurora', swatch: 'linear-gradient(135deg,#ec4899,#8b5cf6,#06b6d4)', pal: ['#4c1d95', '#0284c7', '#ec4899', '#1e1b4b'] },
  sunset: { name: 'Sunset', swatch: 'linear-gradient(135deg,#f97316,#e11d48,#581c87)', pal: ['#7c2d12', '#be185d', '#f59e0b', '#4c1d95'] },
  ocean: { name: 'Ocean', swatch: 'linear-gradient(135deg,#0284c7,#14b8a6,#0f172a)', pal: ['#082f49', '#0284c7', '#14b8a6', '#0f172a'] },
  emerald: { name: 'Emerald', swatch: 'linear-gradient(135deg,#10b981,#ca8a04,#064e3b)', pal: ['#064e3b', '#10b981', '#ca8a04', '#052e16'] },
  obsidian: { name: 'Obsidian', swatch: 'linear-gradient(135deg,#374151,#111827)', pal: ['#14161f', '#2a2e3d', '#475569', '#090a0f'] }
};

const FX_MODES = [
  ['auto', 'Auto'], ['flowers', 'Flowers'], ['snow', 'Snow'],
  ['rain', 'Rain'], ['stars', 'Stardust'], ['embers', 'Embers'], ['off', 'Off']
];

const DEF = {
  style: 'fish', font: 'SF Pro', size: 1, offset: 0,
  bgTheme: 'album', artBg: false, fxMode: 'auto',
  cText: '#ffffff', cHi: '#ffffff', cSec: '#ffffff',
  grain: true, overlay: false, display: null, ovPos: 'bottom', ovArt: true, awake: false,
  pinned: ['vis'], onboarded: false
};
let S = Object.assign({}, DEF, JSON.parse(localStorage.lyrica || '{}'));
// Never auto-open desktop overlay on fresh app launch so you never get stuck in overlay mode
if (!OVERLAY) S.overlay = false;
if (!Array.isArray(S.pinned)) S.pinned = ['vis'];
const save = () => { localStorage.lyrica = JSON.stringify(S); pushOverlay(); };
const styleOf = id => STYLES.find(s => s.id === id) || STYLES[1];

// =============== Pre-baked Film Grain Texture (Zero feTurbulence Stutter!) ===============
const grainDataUrl = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 140;
  const ctx = c.getContext('2d'), img = ctx.createImageData(140, 140), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = (Math.random() * 255) | 0;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return `url(${c.toDataURL('image/png')})`;
})();
$('#grainLayer').style.backgroundImage = grainDataUrl;

// =============== Smooth GPU Mesh Background ===============
const bg = $('#bg'), bctx = bg.getContext('2d', { alpha: false });
let pal = styleOf(S.style).pal.slice(), palTarget = pal.slice();
const parseHex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, t) => {
  const A = parseHex(a), B = parseHex(b);
  return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
};
function drawBg(ctx, w, h, p, t) {
  ctx.fillStyle = '#05060b';
  ctx.fillRect(0, 0, w, h);
  const blobs = [
    [0.14 + 0.12 * Math.sin(t * 0.14), 0.18 + 0.14 * Math.cos(t * 0.11), 0.78, p[0]],
    [0.86 + 0.1 * Math.cos(t * 0.1), 0.34 + 0.18 * Math.sin(t * 0.13), 0.74, p[1]],
    [0.62 + 0.18 * Math.sin(t * 0.08), 0.94 + 0.08 * Math.cos(t * 0.11), 0.7, p[2]],
    [0.28 + 0.14 * Math.cos(t * 0.16), 0.74 + 0.1 * Math.sin(t * 0.09), 0.56, p[3] || p[0]]
  ];
  ctx.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c] of blobs) {
    const g = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, r * w);
    g.addColorStop(0, c + 'cc');
    g.addColorStop(1, c + '00');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.globalCompositeOperation = 'source-over';
}

// =============== Album Art Palette Extractor (Zero CORS via Main Process Data URL) ===============
let artPal = null;
function extractPalette(dataUrl) {
  return new Promise(res => {
    if (!dataUrl) return res(null);
    const img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 24;
        const x = c.getContext('2d'); x.drawImage(img, 0, 0, 24, 24);
        const d = x.getImageData(0, 0, 24, 24).data, buckets = {};
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
          if (mx < 36) continue;
          const sat = mx ? (mx - mn) / mx : 0;
          const k = `${r >> 5},${g >> 5},${b >> 5}`;
          const o = (buckets[k] ||= { n: 0, r: 0, g: 0, b: 0, s: 0 });
          o.n++; o.r += r; o.g += g; o.b += b; o.s += sat;
        }
        const top = Object.values(buckets)
          .map(o => ({ c: [o.r / o.n, o.g / o.n, o.b / o.n], sc: o.n * (0.25 + o.s / o.n) }))
          .sort((a, b) => b.sc - a.sc).slice(0, 4);
        if (!top.length) return res(null);
        while (top.length < 4) top.push(top[top.length - 1]);
        const toHex = c => '#' + c.map(v => Math.round(v * 0.72).toString(16).padStart(2, '0')).join('');
        res(top.map(t => toHex(t.c)));
      } catch { res(null); }
    };
    img.onerror = () => res(null);
    img.src = dataUrl;
  });
}

// =============== Built-in Word-Synced Demo Song (Instant Test for All 13 Styles!) ===============
function makeWordLine(tStart, dur, text) {
  const ws = text.split(/\s+/);
  const wLens = ws.map(w => w.length + 1.5), tot = wLens.reduce((a, b) => a + b, 0);
  let cur = tStart;
  const words = ws.map((w, k) => {
    const dt = (wLens[k] / tot) * dur;
    const o = { w, t: cur, e: cur + dt };
    cur += dt;
    return o;
  });
  return { t: tStart, e: tStart + dur, text, words };
}
const DEMO_LINES = [
  makeWordLine(0.6, 3.6, 'in the city slows down'),
  makeWordLine(4.5, 3.8, 'Every clock in the city slows down'),
  makeWordLine(8.6, 3.8, 'I keep your name like a lucky coin'),
  makeWordLine(12.8, 3.8, 'Dance with me till the morning sun'),
  makeWordLine(17.0, 3.4, 'Gold on the water'),
  makeWordLine(20.8, 3.5, 'moon can hear in the rain'),
  makeWordLine(24.7, 3.9, 'We could drive till the road runs'),
  makeWordLine(29.0, 3.6, 'Stars align in the midnight sky'),
  makeWordLine(33.0, 3.8, 'Firelight burning through the night'),
  makeWordLine(37.2, 3.6, 'Hold my heart till the morning sun')
];
const DEMO_TRACK = { title: 'Morning Sun (Demo)', artist: 'Lyrica Preview', album: 'Liquid Glass', duration: 42, source: 'Demo', playing: true };

// =============== Playback Clock & State ===============
let np = null, clockBase = 0, clockAt = performance.now(), playing = false, trackKey = '';
let lyrPack = null, lyrAltIdx = 0; // lyrPack = { best, alternatives, totalSources }
const curLyr = () => lyrPack?.alternatives?.[lyrAltIdx] || lyrPack?.best || null;

const clock = () => {
  let p = clockBase + (playing ? (performance.now() - clockAt) / 1000 : 0);
  if (np?.source === 'Demo' && np.duration && p >= np.duration) {
    clockBase = 0; clockAt = performance.now(); p = 0;
  }
  return Math.max(0, p);
};

function syncClock(pos, isPlaying) {
  const cur = clock(), drift = pos - cur;
  if (Math.abs(drift) > 0.45 || isPlaying !== playing) {
    clockBase = pos; clockAt = performance.now();
  } else {
    clockBase = cur + drift * 0.18; clockAt = performance.now();
  }
  playing = isPlaying;
}

const fmtTime = s => {
  const sec = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
};

function pushOverlay() {
  if (OVERLAY) return;
  const pos = clock() + S.offset / 1000;
  const lyr = curLyr();
  let curLine = '', nextLine = '';
  if (lyr?.lines?.length) {
    let idx = -1;
    for (let k = 0; k < lyr.lines.length; k++) {
      if (lyr.lines[k].t <= pos) idx = k; else break;
    }
    if (idx >= 0) {
      curLine = lyr.lines[idx].text || '';
      nextLine = lyr.lines[idx + 1]?.text || '';
    }
  }
  const isMob = document.documentElement.classList.contains('mobile');
  if (!S.overlay && !isMob) return;
  lyrica.syncOverlay({
    S, np, playing, pos, lyr, trackKey,
    title: np?.title || 'Lyrica',
    artist: np?.artist || '',
    line: curLine,
    next: nextLine,
    art: np?.art || '',
    progress: np?.duration ? clamp(pos / np.duration) : 0
  });
}

// =============== Ambient Song Atmosphere Engine (Flowers/Petals, Snow, Rain, Stardust, Embers) ===============
const fxCanvas = $('#fx'), fxCtx = fxCanvas.getContext('2d');
let fxType = 'stars', fxParts = [], fxW = 0, fxH = 0;

function resizeFx() {
  if (OVERLAY) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fxW = window.innerWidth; fxH = window.innerHeight;
  fxCanvas.width = Math.round(fxW * dpr);
  fxCanvas.height = Math.round(fxH * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
if (!OVERLAY) { resizeFx(); addEventListener('resize', resizeFx, { passive: true }); }

function detectSongMood(title, lines) {
  const txt = ((title || '') + ' ' + (lines || []).map(l => l.text).join(' ')).toLowerCase();
  const score = re => (txt.match(re) || []).length;
  const sc = {
    flowers: score(/\b(flower|flowers|rose|roses|petal|petals|bloom|blossom|garden|spring|sakura|cherry|lily|meadow|bouquet)\b/g) * 2
      + score(/\b(love|sweet|heart|kiss|honey|pretty)\b/g) * 0.4,
    snow: score(/\b(snow|snowing|winter|cold|ice|icy|freeze|frozen|frost|december|chill|blizzard|polar)\b/g) * 2.2,
    rain: score(/\b(rain|raining|storm|tears|cry|crying|thunder|umbrella|pouring|drown|ocean|waves|water)\b/g) * 1.9,
    embers: score(/\b(fire|burn|burning|flame|flames|heat|blaze|ash|ashes|wild|hot|hell|spark|gold|golden|summer|sun)\b/g) * 1.5,
    stars: score(/\b(star|stars|moon|night|midnight|sky|space|galaxy|dream|dreams|heaven|angel|universe|city|lights)\b/g) * 1.2
  };
  let best = 'stars', top = 0.8;
  for (const [k, v] of Object.entries(sc)) if (v > top) { top = v; best = k; }
  return best;
}

function initParticles(type) {
  fxType = type;
  if (type === 'off') { fxParts = []; fxCtx.clearRect(0, 0, fxW, fxH); return; }
  const count = type === 'rain' ? 75 : type === 'flowers' ? 32 : type === 'snow' ? 52 : 42;
  fxParts = Array.from({ length: count }, () => ({
    x: Math.random() * (fxW || 1280),
    y: Math.random() * (fxH || 800),
    s: 0.45 + Math.random() * 1.05,
    a: Math.random() * Math.PI * 2,
    va: (Math.random() - 0.5) * 0.025,
    vx: (Math.random() - 0.5) * 0.6,
    vy: 0.4 + Math.random() * 1.2,
    ph: Math.random() * 6.28,
    hue: Math.random()
  }));
}

function stepFx(t) {
  if (OVERLAY || fxType === 'off' || !fxParts.length) return;
  fxCtx.clearRect(0, 0, fxW, fxH);
  for (const p of fxParts) {
    if (fxType === 'flowers') {
      p.y += p.vy * 0.9 * p.s;
      p.x += Math.sin(t * 0.9 + p.ph) * 0.75 + 0.35;
      p.a += p.va;
      if (p.y > fxH + 24) { p.y = -24; p.x = Math.random() * fxW; }
      if (p.x > fxW + 24) p.x = -24;
      fxCtx.save();
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.a);
      const r = 6.5 * p.s;
      fxCtx.fillStyle = p.hue > 0.35 ? `rgba(255,188,214,${0.32 + 0.25 * p.s})` : `rgba(255,232,240,${0.28 + 0.22 * p.s})`;
      fxCtx.beginPath();
      fxCtx.moveTo(0, -r);
      fxCtx.bezierCurveTo(r * 0.9, -r * 0.8, r * 1.1, r * 0.5, 0, r);
      fxCtx.bezierCurveTo(-r * 1.1, r * 0.5, -r * 0.9, -r * 0.8, 0, -r);
      fxCtx.fill();
      fxCtx.restore();
    } else if (fxType === 'snow') {
      p.y += p.vy * 0.85 * p.s;
      p.x += Math.sin(t * 0.7 + p.ph) * 0.55;
      if (p.y > fxH + 14) { p.y = -14; p.x = Math.random() * fxW; }
      const r = 2.6 * p.s;
      fxCtx.fillStyle = `rgba(235,246,255,${0.25 + 0.35 * p.s})`;
      fxCtx.beginPath(); fxCtx.arc(p.x, p.y, r, 0, Math.PI * 2); fxCtx.fill();
    } else if (fxType === 'rain') {
      p.y += 9.5 * p.s;
      p.x -= 1.8 * p.s;
      if (p.y > fxH + 30) { p.y = -30; p.x = Math.random() * (fxW + 160); }
      fxCtx.strokeStyle = `rgba(186,230,253,${0.14 + 0.16 * p.s})`;
      fxCtx.lineWidth = 1.1 * p.s;
      fxCtx.beginPath(); fxCtx.moveTo(p.x, p.y); fxCtx.lineTo(p.x + 3.5 * p.s, p.y - 18 * p.s); fxCtx.stroke();
    } else if (fxType === 'embers') {
      p.y -= p.vy * 0.9 * p.s;
      p.x += Math.sin(t * 1.3 + p.ph) * 0.65;
      if (p.y < -16) { p.y = fxH + 16; p.x = Math.random() * fxW; }
      const glow = 0.35 + 0.4 * Math.abs(Math.sin(t * 2 + p.ph));
      fxCtx.fillStyle = p.hue > 0.4 ? `rgba(255,176,72,${glow})` : `rgba(255,108,64,${glow})`;
      fxCtx.beginPath(); fxCtx.arc(p.x, p.y, 2.2 * p.s, 0, Math.PI * 2); fxCtx.fill();
    } else { // stars / stardust
      p.y -= 0.22 * p.s;
      p.x += Math.sin(t * 0.4 + p.ph) * 0.2;
      if (p.y < -10) { p.y = fxH + 10; p.x = Math.random() * fxW; }
      const tw = 0.15 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.6 + p.ph));
      fxCtx.fillStyle = `rgba(255,255,255,${tw})`;
      fxCtx.beginPath(); fxCtx.arc(p.x, p.y, 1.55 * p.s, 0, Math.PI * 2); fxCtx.fill();
    }
  }
}

function refreshAtmosphere() {
  if (OVERLAY) return;
  const target = S.fxMode === 'auto' ? detectSongMood(np?.title, curLyr()?.lines) : S.fxMode;
  if (target !== fxType) initParticles(target);
  const lbl = $('#fxActiveLbl');
  if (lbl) lbl.textContent = S.fxMode === 'auto' ? `Auto · ${target[0].toUpperCase() + target.slice(1)}` : (FX_MODES.find(x => x[0] === S.fxMode)?.[1] || 'Off');
}

// =============== Apply Settings ===============
function applySettings() {
  const r = document.documentElement.style;
  r.setProperty('--font', FONTS[S.font] || FONTS['SF Pro']);
  r.setProperty('--fs', S.size);
  r.setProperty('--txt', S.cText);
  r.setProperty('--hi', S.cHi);
  r.setProperty('--sec', S.cSec);
  document.body.classList.toggle('nograin', !S.grain);
  document.body.classList.toggle('art-bg', !!S.artBg);
  document.body.classList.remove('pos-bottom', 'pos-center', 'pos-top');
  document.body.classList.add('pos-' + S.ovPos);

  const preset = BG_THEMES[S.bgTheme];
  if (S.bgTheme === 'album' && artPal) palTarget = artPal;
  else if (preset?.pal) palTarget = preset.pal;
  else palTarget = styleOf(S.style).pal;

  if (OVERLAY) return;
  const artEl = $('#artBackdrop');
  if (np?.art) { artEl.style.backgroundImage = `url("${np.art}")`; artEl.classList.add('ready'); }
  else { artEl.classList.remove('ready'); }

  $('#pSize').value = S.size;
  $('#sizeVal').textContent = `${Math.round(S.size * 100)}%`;
  const offTxt = `${S.offset > 0 ? '+' : ''}${S.offset} ms`;
  $('#offV').textContent = offTxt;
  $('#offValPop').textContent = offTxt;
  $('#pArtBg').checked = !!S.artBg;
  $('#pGrain').checked = S.grain;
  $('#pCText').value = S.cText;
  $('#pCHi').value = S.cHi;
  $('#pCSec').value = S.cSec;
  $('#ovT').checked = S.overlay;
  $('#ovPos').value = S.ovPos;
  $('#ovArtT').checked = S.ovArt !== false;
  $('#awakeT').checked = S.awake;
  $('#ovBtn').classList.toggle('on', S.overlay);
  $$('.font-opt').forEach(el => el.classList.toggle('on', el.dataset.font === S.font));
  $$('.bg-chip').forEach(el => el.classList.toggle('on', el.dataset.bg === S.bgTheme));
  $$('.fx-chip').forEach(el => el.classList.toggle('on', el.dataset.fx === S.fxMode));
  $$('.tile').forEach(t => {
    t.classList.toggle('sel', t.dataset.id === S.style);
    t.classList.toggle('pinned', S.pinned.includes(t.dataset.id));
  });
  refreshAtmosphere();
}

// =============== Track Loading ===============
async function onTrack() {
  trackKey = `${np.title}|${np.artist}`;
  lyrPack = null; lyrAltIdx = 0; artPal = null; layerKey = '';
  applySettings();

  if (!OVERLAY) {
    $('#title').textContent = np.title;
    $('#artist').textContent = np.artist || np.source;
    $('#durTime').textContent = fmtTime(np.duration);
    $('#lyrSrc').textContent = np.source === 'Demo' ? 'Word sync · Demo' : 'Searching 27 sources…';
    const artImg = $('#art');
    artImg.classList.remove('loaded');
    if (np.art) {
      artImg.onload = () => artImg.classList.add('loaded');
      artImg.src = np.art;
      if (artImg.complete && artImg.naturalWidth > 0) artImg.classList.add('loaded');
    } else artImg.removeAttribute('src');
  }

  if (np.source === 'Demo') {
    lyrPack = { totalSources: 1, best: { source: 'Lyrica Demo', lines: DEMO_LINES, synced: true, wordTimed: true }, alternatives: [{ source: 'Lyrica Demo', lines: DEMO_LINES, synced: true, wordTimed: true }] };
    layerKey = '';
    refreshAtmosphere();
    pushOverlay();
    return;
  }

  const key = trackKey;
  // Fetch artwork (Apple Music embedded / Spotify URL / iTunes fallback, zero CORS) + 28-source lyrics
  lyrica.fetchArt({ title: np.title, artist: np.artist, url: np.art, source: np.source }).then(a => {
    if (key !== trackKey || !a) return;
    np.art = a.dataUrl || a.url;
    if (!OVERLAY && np.art) {
      const artImg = $('#art');
      artImg.onload = () => artImg.classList.add('loaded');
      artImg.src = np.art;
      if (artImg.complete && artImg.naturalWidth > 0) artImg.classList.add('loaded');
      const artEl = $('#artBackdrop');
      artEl.style.backgroundImage = `url("${np.art}")`;
      artEl.classList.add('ready');
    }
    pushOverlay();
    extractPalette(a.dataUrl).then(p => { if (key === trackKey) { artPal = p; applySettings(); } });
  });

  const res = await lyrica.fetchLyrics({ title: np.title, artist: np.artist, album: np.album, duration: np.duration }).catch(() => null);
  if (key !== trackKey) return;
  lyrPack = res; lyrAltIdx = 0; layerKey = '';
  updateSourceTag();
  refreshAtmosphere();
  pushOverlay();
}

function updateSourceTag() {
  if (OVERLAY) return;
  const l = curLyr();
  if (!l) { $('#lyrSrc').textContent = 'No lyrics found'; return; }
  const mode = l.wordTimed ? 'Word' : l.synced ? 'Synced' : 'Est.';
  const alts = lyrPack?.alternatives?.length || 1;
  $('#lyrSrc').textContent = `${mode} · ${l.source}${alts > 1 ? ` (${lyrAltIdx + 1}/${alts})` : ''}`;
}

function startDemo() {
  np = { ...DEMO_TRACK };
  syncClock(0, true);
  clockBase = 0;
  onTrack();
}

// =============== Word-Timing Interpolation ===============
function wordFloat(L, i, pos) {
  const line = L[i];
  const words = line.text.split(/\s+/).filter(Boolean), n = words.length;
  if (line.words && line.words.length === n) {
    for (let k = 0; k < n; k++) {
      const w = line.words[k];
      if (pos < w.t) return { wf: k, end: line.words[n - 1].e };
      if (pos < w.e) return { wf: k + (pos - w.t) / Math.max(w.e - w.t, 0.05), end: line.words[n - 1].e };
    }
    return { wf: n, end: line.words[n - 1].e };
  }
  const nextT = L[i + 1]?.t ?? (line.t + 5.5);
  const span = Math.max(0.8, Math.min((nextT - line.t) * 0.88, line.text.length * 0.078 + 0.75));
  const weights = words.map(w => w.length + 2.2), tot = weights.reduce((a, b) => a + b, 0);
  let p = clamp((pos - line.t) / span) * tot, k = 0;
  while (k < n && p >= weights[k]) { p -= weights[k]; k++; }
  return { wf: k >= n ? n : k + p / weights[k], end: line.t + span };
}

// =============== Stage Layer Engine ===============
const stage = $('#lyrics');
let layer = null, layerKey = '', updater = null;

function setLayer(key, build, instant) {
  if (key === layerKey) return;
  layerKey = key;
  const old = layer;
  if (old) {
    if (instant) old.remove();
    else { old.classList.add('leave'); setTimeout(() => old.remove(), 480); }
  }
  layer = document.createElement('div');
  layer.className = 'layer' + (instant ? '' : ' enter');
  stage.appendChild(layer);
  updater = build(layer);
  if (!instant) requestAnimationFrame(() => requestAnimationFrame(() => layer.classList.remove('enter')));
}

const ctxFor = (L, i) => ({
  words: L[i].text.split(/\s+/).filter(Boolean),
  line: L[i].text,
  next: L[i + 1]?.text,
  prevs: L.slice(Math.max(0, i - 3), i).map(l => l.text),
  i, art: np?.art, artist: np?.artist, title: np?.title
});

// =============== 60/120fps Main Render Loop ===============
let lastT = performance.now(), bgAcc = 0, lastClockTxt = '';
function frame(now) {
  requestAnimationFrame(frame);
  const dt = now - lastT; lastT = now;

  // Smooth mesh background @30fps + Atmosphere FX @60fps
  if (!OVERLAY) {
    stepFx(now / 1000);
    if ((bgAcc += dt) > 33) {
      bgAcc = 0;
      pal = pal.map((c, k) => mixHex(c, palTarget[k] || palTarget[0], 0.055));
      drawBg(bctx, 72, 44, pal, now / 1000);
      if (document.body.classList.contains('lock-mode')) {
        const d = new Date();
        const tStr = `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
        if (tStr !== lastClockTxt) {
          lastClockTxt = tStr;
          $('#lockTime').textContent = tStr;
          $('#lockDate').textContent = d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
        }
      }
    }
  }

  if (!np) {
    setLayer('idle', l => {
      if (OVERLAY) { l.innerHTML = ''; return null; }
      l.innerHTML = `<div class="glass welcome-card">
        <img src="logo.svg" alt="Lyrica">
        <h2>Ready to sing</h2>
        <p>Play any song on Spotify or Apple Music and Lyrica will automatically sync lyrics from 28 sources.</p>
        <div class="welcome-actions">
          <button class="pbtn" id="heroDemo">Preview Demo Song</button>
          <button class="pbtn ghost" id="heroStyles">Browse 16 Styles</button>
        </div>
      </div>`;
      l.querySelector('#heroDemo').onclick = startDemo;
      l.querySelector('#heroStyles').onclick = () => openView('styles');
      return null;
    });
    return;
  }

  const pos = clock() + S.offset / 1000;
  if (!OVERLAY) {
    $('#prog').style.transform = `scaleX(${clamp(pos / (np.duration || 1))})`;
    const ct = fmtTime(pos);
    if ($('#curTime').textContent !== ct) $('#curTime').textContent = ct;
  }

  const lyr = curLyr();
  if (!lyr) {
    const waiting = lyrPack === null;
    setLayer((waiting ? 'load' : 'none') + trackKey, l => {
      l.innerHTML = waiting
        ? `<div class="dots"><i></i><i></i><i></i></div>`
        : `<div class="glass welcome-card"><h2>No lyrics found</h2><p>Try searching manually in Settings or switching tracks.</p></div>`;
      return null;
    });
    return;
  }

  const L = lyr.lines;
  let i = -1;
  for (let k = 0; k < L.length; k++) {
    if (L[k].t <= pos) i = k; else break;
  }
  const st = styleOf(S.style);
  if (i < 0) {
    setLayer('intro' + st.id + trackKey, l => { l.innerHTML = `<div class="dots"><i></i><i></i><i></i></div>`; return null; });
    return;
  }
  const { wf, end } = wordFloat(L, i, pos);
  const nextT = L[i + 1]?.t ?? Infinity;
  if (pos > end + 2.2 && nextT - pos > 3.0) {
    setLayer(`gap${i}:${st.id}`, l => { l.innerHTML = `<div class="dots"><i></i><i></i><i></i></div>`; return null; });
    return;
  }

  setLayer(`${st.id}:${i}:${trackKey}:${lyrAltIdx}`, l => st.mount(l, ctxFor(L, i)), st.swap === 'instant');
  updater?.update(wf);
}

// =============== Now Playing Polling ===============
async function poll() {
  if (OVERLAY) return;
  const info = await lyrica.nowPlaying().catch(() => null);
  if (info) {
    const permB = $('#permBanner');
    if (info.permissionError) {
      $('#permTitle').textContent = `Permission needed for ${info.permissionError}`;
      if (info.permissionError === 'Notification Access') {
        $('#permSub').textContent = 'Enable Lyrica under Android Notification Access to sync Spotify & Apple Music live';
      } else if (info.permissionError === 'Apple Music') {
        $('#permSub').textContent = 'Allow Media & Apple Music access in iPhone Settings to sync live lyrics';
      }
      permB.classList.remove('hidden');
    } else {
      permB.classList.add('hidden');
    }
    const r = info.track;
    $('#spBtn').classList.toggle('running', !!info.spotifyRunning);
    $('#amBtn').classList.toggle('running', !!info.musicRunning);
    $('#spBtn').classList.toggle('active', r?.source === 'Spotify' && r.playing);
    $('#amBtn').classList.toggle('active', r?.source === 'Apple Music' && r.playing);
    updateObStatus(info);

    if (r && r.title) {
      const changed = `${r.title}|${r.artist}` !== trackKey;
      // Real player automatically overrides Demo when it starts playing
      const overrideDemo = np?.source === 'Demo' && r.playing;
      if (!np || (np.source !== 'Manual' && (np.source !== 'Demo' || overrideDemo)) || changed && np.source !== 'Demo') {
        np = Object.assign(np && !changed ? np : {}, r, { art: (np && !changed && np.art) || r.art });
        syncClock(r.position, r.playing);
        if (changed) onTrack();
      }
    } else if (np && np.source !== 'Manual' && np.source !== 'Demo') {
      playing = false;
    }
    updatePlayIcon();
    if (S.awake) lyrica.keepAwake(playing);
    if (S.overlay) pushOverlay();
  }
  setTimeout(poll, 1000);
}

function updateObStatus(info, explicit) {
  if (!info || OVERLAY) return;
  const sp = $('#obSpCard'), am = $('#obAmCard');
  if (!sp || !am) return;
  sp.classList.toggle('ok', !!info.spotifyRunning && info.permissionError !== 'Spotify');
  am.classList.toggle('ok', !!info.musicRunning && info.permissionError !== 'Apple Music');
  $('#obSpState').textContent = info.permissionError === 'Spotify' ? 'Permission required' : info.spotifyRunning ? 'Connected & ready' : 'Not open';
  $('#obAmState').textContent = info.permissionError === 'Apple Music' ? 'Permission required' : info.musicRunning ? 'Connected & ready' : 'Not open';
  if (info.permissionError) {
    if (info.permissionError === 'Notification Access') {
      $('#obPermStatus').textContent = 'Enable Notification Access for Lyrica so it can read Spotify & Apple Music live on Android.';
    } else if (info.permissionError === 'Apple Music') {
      $('#obPermStatus').textContent = 'Allow Media & Apple Music access in iPhone Settings, or connect Spotify below.';
    } else {
      $('#obPermStatus').textContent = `Permission needed for ${info.permissionError}. Click "Open Privacy Settings" and toggle Lyrica ON under Automation.`;
    }
  } else if (info.track) {
    $('#obPermStatus').textContent = `Connected! Detected "${info.track.title}" on ${info.track.source}.`;
  } else if (explicit) {
    $('#obPermStatus').textContent = (info.spotifyRunning || info.musicRunning)
      ? 'Players detected! Play any track in Spotify or Apple Music to sync live.'
      : 'Open Spotify or Apple Music and play any track — Lyrica will sync automatically.';
  }
}

function updatePlayIcon() {
  if (OVERLAY) return;
  $('#playIco').innerHTML = playing
    ? '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>'
    : '<path d="M8 5v14l11-7z"/>';
}

// =============== Main UI Builder ===============
let openView = () => {};
function buildUI() {
  lyrica.platform().then(p => {
    document.body.classList.add(p === 'darwin' ? 'mac' : 'win');
    if (p !== 'darwin') $('#permHint').textContent = 'Windows reads Spotify & Apple Music via System Media Controls automatically';
  });
  lyrica.sourceCount().then(n => { $('#srcCountBadge').textContent = n; });
  document.body.classList.add('onstage');

  // Navigation & Sliding Liquid Thumb
  let activeView = 'stage', activePop = null;
  const moveThumb = btn => {
    const th = $('#thumbSel');
    if (!btn) { th.style.opacity = '0'; return; }
    th.style.opacity = '1';
    th.style.left = btn.offsetLeft + 'px';
    th.style.width = btn.offsetWidth + 'px';
  };
  const closePops = () => {
    activePop = null;
    $$('.popover').forEach(p => p.classList.remove('open'));
    $$('#dock button').forEach(b => b.classList.remove('pop-on'));
    $$('#mobileNav button').forEach(b => b.classList.remove('on'));
    $(`#mobileNav button[data-mact="${activeView}"]`)?.classList.add('on');
    $('#mobileSheetBar')?.classList.remove('show');
    document.body.classList.remove('pop-open');
  };
  openView = v => {
    closePops();
    activeView = v;
    $$('.view').forEach(x => x.classList.toggle('on', x.id === v));
    document.body.classList.toggle('onstage', v === 'stage');
    $$('#dock button').forEach(b => b.classList.toggle('on', b.dataset.act === v));
    $$('#mobileNav button').forEach(b => b.classList.toggle('on', b.dataset.mact === v));
    $('#setBtn').classList.toggle('on', v === 'settings');
    moveThumb($(`#dock button[data-act="${v}"]`));
    if (v === 'styles') requestAnimationFrame(fitThumbs);
  };

  const openPop = (id, triggerBtn, showLookBar = false) => {
    if (activePop === id) { closePops(); return; }
    closePops();
    activePop = id;
    const pop = $('#' + id);
    if (triggerBtn && window.innerWidth > 820) {
      const rect = triggerBtn.getBoundingClientRect();
      pop.style.left = Math.max(16, Math.min(window.innerWidth - 330, rect.left + rect.width / 2 - 150)) + 'px';
      triggerBtn.classList.add('pop-on');
    }
    pop.classList.add('open');
    if (showLookBar && window.innerWidth <= 820) {
      $('#mobileSheetBar')?.classList.add('show');
      $$('.ms-tab').forEach(t => t.classList.toggle('on', t.dataset.pop === id));
    }
    document.body.classList.add('pop-open');
  };

  $$('#dock button').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const act = btn.dataset.act;
      if (act === 'stage' || act === 'styles') return openView(act);
      if (act === 'lock') {
        closePops();
        openView('stage');
        document.body.classList.add('lock-mode');
        lyrica.setFullscreen(true);
        return;
      }
      if (act.startsWith('pop:')) openPop('pop-' + act.slice(4), btn, false);
    };
  });

  // Mobile Bottom Bar Navigation
  $$('#mobileNav button').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      const act = btn.dataset.mact;
      if (act === 'stage' || act === 'styles' || act === 'settings') return openView(act);
      if (act === 'look') {
        openPop('pop-aes', null, true);
        $$('#mobileNav button').forEach(b => b.classList.toggle('on', b === btn));
      } else if (act === 'search') {
        openPop('pop-search', null, false);
        $$('#mobileNav button').forEach(b => b.classList.toggle('on', b === btn));
      }
    };
  });
  $$('.ms-tab').forEach(tab => {
    tab.onclick = e => {
      e.stopPropagation();
      openPop(tab.dataset.pop, null, true);
      $$('#mobileNav button').forEach(b => b.classList.toggle('on', b.dataset.mact === 'look'));
    };
  });
  $('#mobileSheetClose')?.addEventListener('click', closePops);
  $('#searchClose')?.addEventListener('click', closePops);
  $('#mSpLaunch')?.addEventListener('click', () => lyrica.mediaControl('open', 'Spotify'));
  $('#mAmLaunch')?.addEventListener('click', () => lyrica.mediaControl('open', 'Apple Music'));
  $('#mGoSpotifySetup')?.addEventListener('click', () => { closePops(); openView('settings'); });
  $('#mQGo')?.addEventListener('click', () => {
    const t = $('#mQT').value.trim(), a = $('#mQA').value.trim();
    if (!t) return;
    np = { title: t, artist: a, album: '', duration: 220, source: 'Manual', playing: true };
    syncClock(0, true); clockBase = 0; onTrack(); closePops(); openView('stage');
  });

  // Spotify PKCE UI wiring (iPhone / Android / Web)
  const spApi = window.lyricaSpotify;
  if (spApi) {
    $('#spCid').value = spApi.clientId();
    $('#spRedirectVal').textContent = spApi.redirectUri();
    const syncSpLabel = () => {
      const conn = spApi.isConnected();
      $('#spConnectBtn').textContent = conn ? 'Disconnect' : 'Connect';
      $('#spConnTag').textContent = conn ? 'Spotify Connected' : 'Not connected';
      if (conn) $('#spStatusHint').textContent = 'Connected to Spotify! Play any song in Spotify to sync live.';
    };
    syncSpLabel();
    $('#spConnectBtn').onclick = () => {
      if (spApi.isConnected()) { spApi.disconnect(); syncSpLabel(); return; }
      const cid = $('#spCid').value.trim();
      if (!cid) { $('#spStatusHint').textContent = 'Paste a Spotify Client ID from developer.spotify.com first.'; return; }
      spApi.connect(cid).catch(err => { $('#spStatusHint').textContent = err.message; });
    };
    $('#spCopyUri').onclick = () => {
      navigator.clipboard?.writeText(spApi.redirectUri()).catch(() => {});
      $('#spCopyUri').textContent = 'Copied';
      setTimeout(() => { $('#spCopyUri').textContent = 'Copy'; }, 1500);
    };
  } else {
    $('#spConnectRow')?.style.setProperty('display', 'none');
    $('#spRedirectRow')?.style.setProperty('display', 'none');
  }

  $('#brandBtn').onclick = () => openView('stage');
  $('#setBtn').onclick = () => openView(activeView === 'settings' ? 'stage' : 'settings');
  document.addEventListener('click', e => {
    if (activePop && !e.target.closest('#popovers') && !e.target.closest('#dock') && !e.target.closest('#mobileNav')) closePops();
  });
  setTimeout(() => moveThumb($('#dock button.on')), 40);

  // Lock screen exit
  const exitLock = () => {
    if (!document.body.classList.contains('lock-mode')) return;
    document.body.classList.remove('lock-mode');
    lyrica.setFullscreen(false);
  };
  $('#exitLock').onclick = exitLock;

  // Player Quick-Launch Pills
  $('#spBtn').onclick = () => lyrica.mediaControl('open', 'Spotify');
  $('#amBtn').onclick = () => lyrica.mediaControl('open', 'Apple Music');

  // Now Playing Controls
  $('#playBtn').onclick = () => {
    if (!np) return startDemo();
    if (np.source === 'Demo' || np.source === 'Manual') {
      syncClock(clock(), !playing); updatePlayIcon(); pushOverlay();
    } else {
      lyrica.mediaControl('playpause', np.source);
      syncClock(clock(), !playing); updatePlayIcon();
    }
  };
  $('#prevBtn').onclick = () => {
    if (!np) return;
    if (np.source === 'Demo' || np.source === 'Manual') { syncClock(0, playing); }
    else lyrica.mediaControl('prev', np.source);
  };
  $('#nextBtn').onclick = () => {
    if (!np) return;
    if (np.source === 'Demo' || np.source === 'Manual') { syncClock((clock() + 4) % np.duration, playing); }
    else lyrica.mediaControl('next', np.source);
  };
  $('#barWrap').onclick = e => {
    if (!np || !np.duration) return;
    const rect = $('.bar').getBoundingClientRect();
    const frac = clamp((e.clientX - rect.left) / rect.width);
    const target = frac * np.duration;
    syncClock(target, playing);
    if (np.source !== 'Demo' && np.source !== 'Manual') lyrica.mediaControl('seek', np.source, target);
    pushOverlay();
  };
  $('#lyrSrc').onclick = () => {
    const alts = lyrPack?.alternatives;
    if (!alts || alts.length < 2) return;
    lyrAltIdx = (lyrAltIdx + 1) % alts.length;
    layerKey = '';
    updateSourceTag();
    pushOverlay();
  };

  // Build All Styles Gallery (sorted with pinned first, lightweight live previews!)
  const STYLE_SAMPLES = {
    ship: { words: ['in', 'the', 'city', 'slows', 'down'], i: 2, wf: 2.4 },
    fish: { words: ['the', 'morning', 'sun'], i: 1, wf: 1.5, next: '' },
    vis: { words: ['Gold'], i: 3, wf: 0.4, prevs: ['on the water'], next: 'moon can hear' },
    fv: { words: ['moon', 'can', 'hear'], i: 4, wf: 2.3 },
    code: { words: ['run'], i: 2, wf: 0.9, prevs: ['we could drive', 'till the road'] },
    codev: { words: ['morning'], i: 3, wf: 0.9, prevs: ['dance with me', 'till the'] },
    branch: { words: ['in', 'the', 'city', 'slows', 'down'], i: 5, wf: 4.5 },
    web: { words: ['moon', 'can', 'hear', 'the', 'rain', 'fall'], i: 6, wf: 3.5 },
    const: { words: ['road', 'runs', 'far'], i: 2, wf: 2.4 },
    msg: { words: ['Dance with me till the morning'], i: 2, wf: 4.5, prevs: ['Every clock in the city slows down', 'I keep your name like a lucky coin'], artist: 'Marina Bay', title: 'Singapore' },
    money: { words: ['the morning sun'], i: 3, wf: 2.2 },
    map: { words: ['We could drive till the road runs'], i: 4, wf: 4.2, artist: 'Seller & Co St' },
    notif: { words: ['Is it you I hear in the rain?'], i: 5, wf: 5.5, prevs: ['Dance with me till the morning sun'], next: 'Gold on the water, try to find' },
    sing: { words: ['Dance', 'with', 'me', 'till', 'morning'], i: 2, wf: 2.6, prevs: ['I keep your name like a lucky coin'], next: 'Gold on the water, moon can hear' },
    vinyl: { words: ['Every', 'clock', 'slows', 'down'], i: 2, wf: 2.3, artist: 'Lyrica Vinyl', title: 'Midnight', next: 'Dance with me till the morning sun' },
    island: { words: ['Gold', 'on', 'the', 'water'], i: 3, wf: 2.4, artist: 'Lyrica', title: 'Morning Sun', next: 'Moon can hear in the rain' }
  };

  function renderGrid() {
    const sorted = [...STYLES].sort((a, b) => (S.pinned.includes(b.id) ? 1 : 0) - (S.pinned.includes(a.id) ? 1 : 0));
    $('#grid').innerHTML = sorted.map(s => `
      <div class="tile ${S.style === s.id ? 'sel' : ''} ${S.pinned.includes(s.id) ? 'pinned' : ''}" data-id="${s.id}" data-cat="${s.cat}">
        <div class="thumb" style="background:radial-gradient(75% 90% at 8% 12%,${s.pal[0]},transparent 72%),radial-gradient(75% 90% at 92% 28%,${s.pal[1]},transparent 72%),radial-gradient(65% 85% at 72% 108%,${s.pal[2]},transparent 72%),#05060b">
          <button class="pin-btn" title="Pin style">
            <svg viewBox="0 0 24 24"><path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>
          </button>
          <span class="badge">✓ Selected</span>
          <div class="tgrain" style="background-image:${grainDataUrl}"></div>
          <div class="stagebox"><div class="layer"></div></div>
        </div>
        <b>${s.name}</b>
        <small>${s.cat}</small>
      </div>`).join('');

    $$('.tile').forEach(t => {
      const s = styleOf(t.dataset.id), l = t.querySelector('.layer');
      const sp = STYLE_SAMPLES[s.id] || { words: ['the', 'morning', 'sun'], i: 1, wf: 1.5 };
      const ctx = {
        words: sp.words, line: sp.words.join(' '),
        next: sp.next ?? '', prevs: sp.prevs || [], i: sp.i,
        artist: sp.artist || 'Lyrica', title: sp.title || ''
      };
      const u = s.mount(l, ctx);
      u?.update(sp.wf);

      t.querySelector('.pin-btn').onclick = e => {
        e.stopPropagation();
        if (S.pinned.includes(s.id)) S.pinned = S.pinned.filter(x => x !== s.id);
        else S.pinned.unshift(s.id);
        save(); renderGrid(); applyFilter();
      };
      t.onclick = () => {
        S.style = s.id; save(); layerKey = ''; applySettings(); openView('stage');
      };
    });
    fitThumbs();
  }

  let curCat = 'all';
  const applyFilter = () => $$('.tile').forEach(t => t.classList.toggle('hide', curCat !== 'all' && t.dataset.cat !== curCat));
  $$('#catFilter button').forEach(b => {
    b.onclick = () => {
      curCat = b.dataset.cat;
      $$('#catFilter button').forEach(x => x.classList.toggle('on', x === b));
      applyFilter();
    };
  });

  function fitThumbs() {
    $$('.thumb').forEach(th => {
      const w = th.clientWidth;
      if (w > 20) th.querySelector('.stagebox').style.transform = `scale(${w / 1000})`;
    });
  }
  new ResizeObserver(fitThumbs).observe($('#grid'));
  renderGrid();

  // Build Font Popover List
  $('#fontList').innerHTML = Object.keys(FONTS).map(f =>
    `<div class="font-opt" data-font="${f}" style="font-family:${FONTS[f].replace(/"/g, "'")}"><span>${f}</span><span class="chk">✓</span></div>`
  ).join('');
  $$('.font-opt').forEach(el => {
    el.onclick = () => { S.font = el.dataset.font; save(); applySettings(); };
  });

  // Build Background Presets & Atmosphere FX Chips
  $('#bgPresets').innerHTML = Object.entries(BG_THEMES).map(([id, o]) =>
    `<button class="bg-chip" data-bg="${id}"><i style="background:${o.swatch}"></i><span>${o.name}</span></button>`
  ).join('');
  $$('.bg-chip').forEach(b => b.onclick = () => { S.bgTheme = b.dataset.bg; save(); applySettings(); });

  $('#fxPresets').innerHTML = FX_MODES.map(([id, label]) =>
    `<button class="fx-chip" data-fx="${id}">${label}</button>`
  ).join('');
  $$('.fx-chip').forEach(b => b.onclick = () => { S.fxMode = b.dataset.fx; save(); applySettings(); });

  // Wire Popovers & Settings
  const set = (k, v) => { S[k] = v; save(); applySettings(); };
  $('#pSize').oninput = e => set('size', +e.target.value);
  $$('[data-off]').forEach(b => b.onclick = () => {
    const d = +b.dataset.off;
    set('offset', d === 0 ? 0 : S.offset + d);
  });
  $$('.stepper button').forEach(b => b.onclick = () => set('offset', S.offset + +b.dataset.d));
  $('#pArtBg').onchange = e => set('artBg', e.target.checked);
  $('#pGrain').onchange = e => set('grain', e.target.checked);
  $('#pCText').oninput = e => set('cText', e.target.value);
  $('#pCHi').oninput = e => set('cHi', e.target.value);
  $('#pCSec').oninput = e => set('cSec', e.target.value);
  $('#resetColors').onclick = () => { S.cText = '#ffffff'; S.cHi = '#ffffff'; S.cSec = '#ffffff'; S.bgTheme = 'album'; S.artBg = false; S.fxMode = 'auto'; save(); applySettings(); };

  // First-Run Setup Onboarding Wizard
  let obStep = 0;
  const showObStep = idx => {
    obStep = idx;
    $$('.ob-page').forEach((p, k) => p.classList.toggle('on', k === idx));
    $$('.ob-steps i').forEach((d, k) => d.classList.toggle('on', k <= idx));
  };
  const openOnboarding = () => {
    showObStep(0);
    $('#onboarding').classList.remove('hidden');
  };
  $('#obNext0').onclick = () => { showObStep(1); lyrica.nowPlaying().then(updateObStatus).catch(() => {}); };
  $('#obBack1').onclick = () => showObStep(0);
  $('#obNext1').onclick = () => showObStep(2);
  $('#obBack2').onclick = () => showObStep(1);
  $('#obOpenSp').onclick = () => lyrica.mediaControl('open', 'Spotify');
  $('#obOpenAm').onclick = () => lyrica.mediaControl('open', 'Apple Music');
  $('#obOpenPriv').onclick = () => lyrica.openPermissions();
  $('#obTestPerm').onclick = async () => {
    $('#obPermStatus').textContent = 'Checking Spotify & Apple Music…';
    const info = await lyrica.nowPlaying().catch(() => null);
    updateObStatus(info, true);
  };

  // Step 3 chips (pick starting style & background)
  const quickStyles = ['fish', 'ship', 'sing', 'msg', 'vis', 'code', 'vinyl', 'island', 'branch', 'notif'];
  $('#obStyleChips').innerHTML = quickStyles.map(id => {
    const s = styleOf(id);
    return `<button class="ob-chip ${S.style === id ? 'on' : ''}" data-st="${id}">${s.name}</button>`;
  }).join('');
  $$('#obStyleChips .ob-chip').forEach(b => b.onclick = () => {
    S.style = b.dataset.st; save(); applySettings();
    $$('#obStyleChips .ob-chip').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#obBgChips').innerHTML = Object.entries(BG_THEMES).map(([id, o]) =>
    `<button class="ob-chip ${S.bgTheme === id ? 'on' : ''}" data-bg="${id}"><i style="background:${o.swatch}"></i>${o.name}</button>`
  ).join('');
  $$('#obBgChips .ob-chip').forEach(b => b.onclick = () => {
    S.bgTheme = b.dataset.bg; save(); applySettings();
    $$('#obBgChips .ob-chip').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#obFxAuto').checked = S.fxMode !== 'off';
  $('#obFxAuto').onchange = e => set('fxMode', e.target.checked ? 'auto' : 'off');
  $('#obFinish').onclick = () => {
    S.onboarded = true; save();
    $('#onboarding').classList.add('hidden');
  };
  $('#rerunObBtn').onclick = () => openOnboarding();
  if (!S.onboarded) openOnboarding();

  lyrica.platform().then(p => {
    if (p === 'android') {
      $('#permHint').textContent = 'Allow Notification Access so Lyrica reads Spotify & Apple Music live';
      $('#obPermSub').textContent = 'On Android, tap Open Privacy Settings and enable Notification Access for Lyrica to sync Spotify, Apple Music & YouTube Music.';
      $('#obOpenPriv').style.display = 'inline-flex';
    } else if (p === 'ios') {
      $('#permHint').textContent = 'Allow Media & Apple Music access in iPhone Settings (or connect Spotify below)';
      $('#obPermSub').textContent = 'Allow Apple Music access when asked, or connect your Spotify account in Settings to sync live lyrics on iPhone.';
      $('#obOpenPriv').style.display = 'inline-flex';
    } else if (p === 'web') {
      $('#permHint').textContent = 'Connect Spotify in Settings below or search any song to sync live';
      $('#obPermSub').textContent = 'Connect Spotify in Settings (or tap Preview Demo / Search) to sync live lyrics right in Safari or Chrome.';
      $('#obOpenPriv').style.display = 'none';
    } else if (p !== 'darwin') {
      $('#obPermSub').textContent = 'On Windows, Lyrica connects automatically to Spotify, Apple Music, and all Windows Media players — no extra permissions needed.';
      $('#obOpenPriv').style.display = 'none';
    }
  });

  $('#awakeT').onchange = e => { set('awake', e.target.checked); lyrica.keepAwake(e.target.checked && playing); };
  $('#ovPos').onchange = e => set('ovPos', e.target.value);
  $('#ovArtT').onchange = e => set('ovArt', e.target.checked);
  const setOverlay = async on => {
    S.overlay = on; save(); applySettings();
    await lyrica.overlay(on, S.display);
    setTimeout(pushOverlay, 400);
  };
  $('#ovT').onchange = e => setOverlay(e.target.checked);
  $('#ovBtn').onclick = () => setOverlay(!S.overlay);
  lyrica.onOverlayClosed(() => { if (S.overlay) { S.overlay = false; save(); applySettings(); } });

  lyrica.displays().then(ds => {
    $('#disp').innerHTML = ds.map(d =>
      `<option value="${d.id}" ${d.id == S.display || (!S.display && d.primary) ? 'selected' : ''}>${d.name} (${d.size})${d.primary ? ' · Main' : ''}</option>`
    ).join('');
  });
  $('#disp').onchange = e => { set('display', +e.target.value); if (S.overlay) setOverlay(true); };

  $('#perm').onclick = () => lyrica.openPermissions();
  $('#permBannerBtn').onclick = () => lyrica.openPermissions();
  $('#demoBtnSettings').onclick = () => { startDemo(); openView('stage'); };
  $('#qGo').onclick = () => {
    if (!$('#qT').value.trim()) return;
    np = { title: $('#qT').value.trim(), artist: $('#qA').value.trim(), album: '', duration: 220, source: 'Manual', playing: true };
    syncClock(0, true); clockBase = 0; onTrack(); openView('stage');
  };

  // Auto-hide chrome on idle
  let idleT;
  const wake = () => {
    document.body.classList.remove('idle');
    clearTimeout(idleT);
    idleT = setTimeout(() => document.body.classList.add('idle'), 3000);
  };
  addEventListener('mousemove', wake, { passive: true });
  addEventListener('keydown', e => {
    wake();
    if (e.key === 'Escape') { exitLock(); closePops(); }
    if (e.key === 'ArrowLeft') set('offset', S.offset - 100);
    if (e.key === 'ArrowRight') set('offset', S.offset + 100);
    if (e.key === ' ' && e.target.tagName !== 'INPUT' && activeView === 'stage') { e.preventDefault(); $('#playBtn').click(); }
  });
  wake();
}

// =============== Overlay Window Mode ===============
if (OVERLAY) {
  document.documentElement.classList.add('overlay');
  document.body.classList.add('overlay');
  lyrica.onOverlayState(d => {
    if (d.S) S = Object.assign({}, DEF, d.S);
    np = d.np;
    trackKey = d.trackKey || '';
    if (d.lyr) lyrPack = { best: d.lyr, alternatives: [d.lyr] };
    syncClock(d.pos || 0, !!d.playing);
    applySettings();
    const card = $('#ovArtCard');
    if (np && S.ovArt !== false) {
      $('#ovTitle').textContent = np.title || '';
      $('#ovArtist').textContent = np.artist || np.source || '';
      $('#ovArt').src = np.art || '';
      card.classList.remove('hidden');
    } else {
      card.classList.add('hidden');
    }
  });
} else {
  buildUI();
  poll();
}

applySettings();
requestAnimationFrame(frame);

// Lyrica 13-Style Kinetic & Motion Engine (GPU-composited 60/120fps)
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const rnd = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const chunk = (a, n) => { const r = []; for (let i = 0; i < a.length; i += n) r.push(a.slice(i, i + n)); return r; };
const NS = 'http://www.w3.org/2000/svg';

// Crisp inline SVG glyphs (SF-Symbols grade, zero raw OS emojis!)
const SVG_GLYPHS = {
  star: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8z"/></svg>',
  moon: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/></svg>',
  sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v3M12 19v3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1L7 17M17 7l2.1-2.1"/></g></svg>',
  heart: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-7.5-4.8-9.5-9.2C1 8.5 3.2 5 6.8 5c2.1 0 3.7 1.1 5.2 2.9C13.5 6.1 15.1 5 17.2 5 20.8 5 23 8.5 21.5 11.8 19.5 16.2 12 21 12 21z"/></svg>',
  flower: '<svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="12" cy="6.2" r="3.4"/><circle cx="17.5" cy="10.2" r="3.4"/><circle cx="15.4" cy="16.6" r="3.4"/><circle cx="8.6" cy="16.6" r="3.4"/><circle cx="6.5" cy="10.2" r="3.4"/></g><circle cx="12" cy="12" r="2.7" fill="#0b0d14" opacity=".45"/></svg>',
  snow: '<svg viewBox="0 0 24 24"><g stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"><path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5M4.5 10.5L7.5 9.5l-.5-3M19.5 13.5l-3 1 .5 3"/></g></svg>',
  cloud: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M7.5 18.5h10a4.5 4.5 0 0 0 .8-8.9A6 6 0 0 0 6.7 8.2 4.2 4.2 0 0 0 7.5 18.5z"/></svg>',
  diamond: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 4h12l4 5.5L12 21 2 9.5 6 4z"/></svg>',
  ear: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 10a6 6 0 1 1 11.2 3c-.9 1.6-2.2 2.4-2.7 4-.4 1.3-1.4 2.5-3 2.5-1.5 0-2.5-1-2.5-2.3M10 10a2.5 2.5 0 1 1 4.5 1.5"/></svg>',
  spark: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 1l2.4 8.6L23 12l-8.6 2.4L12 23l-2.4-8.6L1 12l8.6-2.4z"/></svg>',
  bolt: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
  drop: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.5S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5z"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  flame: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2c1.5 4.2 6 6.2 6 11.2a6 6 0 1 1-12 0c0-2.5 1.3-4.6 2.7-6.2.1 1.7 1.1 2.7 2.2 3.1C10.5 7.4 11.2 4.5 12 2z"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2" d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/></svg>',
  note: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M17 3v11.5a3.5 3.5 0 1 1-2-3.2V6.5L9 8v8.5a3.5 3.5 0 1 1-2-3.2V5.5L17 3z"/></svg>',
  crown: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M3 18h18l1-11-5.5 4L12 4 7.5 11 2 7z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
  chat: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3C6.5 3 2 6.9 2 11.7c0 2.5 1.2 4.7 3.2 6.3-.2 1.4-.9 2.6-1.7 3.4 1.9-.1 3.9-.7 5.3-1.6 1 .3 2.1.4 3.2.4 5.5 0 10-3.9 10-8.5S17.5 3 12 3z"/></svg>'
};

const WORD_GLYPH = {
  gold: 'star', golden: 'star', star: 'star', stars: 'star', shine: 'spark', light: 'spark', lights: 'spark', magic: 'spark', bright: 'spark',
  diamond: 'diamond', diamonds: 'diamond', crystal: 'diamond', jewel: 'diamond', ring: 'diamond',
  flower: 'flower', flowers: 'flower', rose: 'flower', roses: 'flower', bloom: 'flower', blossom: 'flower', petal: 'flower', petals: 'flower', garden: 'flower', spring: 'flower', cherry: 'flower',
  snow: 'snow', winter: 'snow', cold: 'snow', ice: 'snow', freeze: 'snow', frost: 'snow', december: 'snow', chill: 'snow',
  sky: 'cloud', cloud: 'cloud', clouds: 'cloud', heaven: 'cloud', fly: 'cloud', flying: 'cloud', wind: 'cloud',
  moon: 'moon', night: 'moon', tonight: 'moon', midnight: 'moon', dark: 'moon', dream: 'moon', dreams: 'moon', sleep: 'moon',
  sun: 'sun', morning: 'sun', sunrise: 'sun', day: 'sun', summer: 'sun', warm: 'sun', dawn: 'sun',
  love: 'heart', heart: 'heart', loved: 'heart', baby: 'heart', kiss: 'heart', hold: 'heart', feel: 'heart', soul: 'heart',
  hear: 'ear', listen: 'ear', sound: 'ear', voice: 'ear', whisper: 'ear', call: 'ear',
  rain: 'drop', water: 'drop', ocean: 'drop', sea: 'drop', tears: 'drop', cry: 'drop', crying: 'drop', wave: 'drop', river: 'drop',
  fire: 'flame', burn: 'flame', burning: 'flame', flame: 'flame', hot: 'flame', wild: 'flame',
  thunder: 'bolt', lightning: 'bolt', storm: 'bolt', electric: 'bolt', fast: 'bolt', run: 'bolt', runs: 'bolt',
  time: 'clock', clock: 'clock', wait: 'clock', waiting: 'clock', slow: 'clock', slows: 'clock', forever: 'clock',
  eyes: 'eye', see: 'eye', look: 'eye', watch: 'eye', blind: 'eye', blinding: 'eye',
  music: 'note', song: 'note', sing: 'note', dance: 'note', dancing: 'note', beat: 'note', rhythm: 'note',
  king: 'crown', queen: 'crown', crown: 'crown', city: 'pin', road: 'pin', home: 'pin', world: 'pin', drive: 'pin'
};

function glyphFor(word) {
  const key = (word || '').toLowerCase().replace(/[^a-z]/g, '');
  const g = WORD_GLYPH[key];
  return g ? `<i class="vg">${SVG_GLYPHS[g]}</i>` : '';
}

function stater(els) {
  let last = -99;
  return wf => {
    const wi = Math.floor(wf);
    if (wi === last) return wi;
    last = wi;
    for (let k = 0; k < els.length; k++) {
      els[k].classList.toggle('sung', k < wi);
      els[k].classList.toggle('now', k === wi);
    }
    return wi;
  };
}

const spans = words => words.map((w, k) => `<span class="w" data-k="${k}">${esc(w)}</span>`).join(' ');

// Smooth optical Fisheye lens (pure GPU transform + opacity)
function fisheyeLens(els, wf, base = 0.62, amp = 0.72, sigma = 1.45) {
  for (let k = 0; k < els.length; k++) {
    const d = (k + 0.5) - wf;
    const g = Math.exp(-(d * d) / sigma);
    const sc = base + amp * g;
    const ty = d * 6 * (1 - g);
    els[k].style.transform = `translate3d(0,${ty.toFixed(1)}px,0) scale(${sc.toFixed(3)})`;
    els[k].style.opacity = (0.32 + 0.68 * g).toFixed(3);
  }
}

const STYLES = [
  // 1. SHIP — Kinetic 3D drifting staggered stack (exact screenshot 1 look)
  {
    id: 'ship', name: 'Ship', cat: 'Kinetic type',
    pal: ['#0a2558', '#0e5a7a', '#d97736', '#16356b'],
    mount(root, c) {
      const n = c.words.length;
      const sz = n > 8 ? 3.2 : n > 5 ? 3.9 : 4.6;
      const offs = [-0.55, -0.25, 0.15, -0.95, 0.55, -0.35, 0.8, -0.65, 0.25, -0.1];
      root.innerHTML = `<div class="ship"><div class="wall" style="font-size:${sz}em">${
        c.words.map((w, k) => `<div class="srow" style="--ox:${offs[k % offs.length]}em"><span class="w">${esc(w)}</span></div>`).join('')
      }</div></div>`;
      const els = [...root.querySelectorAll('.w')], st = stater(els);
      return { update: wf => st(wf) };
    }
  },

  // 2. FISHEYE — Radial bulging kinetic stack with crisp dark/light sticker pill
  {
    id: 'fish', name: 'Fisheye', cat: 'Kinetic type',
    pal: ['#4a126e', '#9d1d6b', '#d96c34', '#6b1c8a'],
    mount(root, c) {
      const rows = c.words.length <= 4 ? c.words.map(w => [w]) : chunk(c.words, Math.ceil(c.words.length / 3));
      let k = 0;
      root.innerHTML = `<div class="fish">${
        rows.map(r => `<div class="frow">${r.map(w => `<span class="w" data-k="${k++}">${esc(w)}</span>`).join(' ')}</div>`).join('')
      }${c.next ? `<div class="nextl">${esc(c.next)}</div>` : ''}</div>`;
      const els = [...root.querySelectorAll('.w')], st = stater(els);
      return { update: wf => { fisheyeLens(els, wf, 0.64, 0.72, 1.35); st(wf); } };
    }
  },

  // 3. VISUAL — Crisp focal word + vector glyph + miniature stacked context lines
  {
    id: 'vis', name: 'Visual', cat: 'Kinetic type',
    pal: ['#063d34', '#0d6e5c', '#c89b2d', '#094f43'],
    mount(root, c) {
      const focalIdx = Math.max(0, c.words.findIndex(w => WORD_GLYPH[w.toLowerCase().replace(/[^a-z]/g, '')]));
      const prevLine = c.prevs[c.prevs.length - 1] || '';
      root.innerHTML = `<div class="vis">
        <div class="v-ctx top">${esc(prevLine)}</div>
        <div class="v-main">${c.words.map((w, k) => {
          const g = glyphFor(w) || (k === focalIdx ? `<i class="vg">${SVG_GLYPHS.star}</i>` : '');
          return `<span class="w" data-k="${k}">${g}${esc(w)}</span>`;
        }).join(' ')}</div>
        <div class="v-ctx bot">${esc(c.next || '')}</div>
      </div>`;
      const els = [...root.querySelectorAll('.v-main .w')], st = stater(els);
      return { update: wf => st(wf) };
    }
  },

  // 4. FISHEYE VISUAL — Italic/bold fisheye bulge + tilted sticker badge + inline glyphs
  {
    id: 'fv', name: 'Fisheye Visual', cat: 'Kinetic type',
    pal: ['#571235', '#a6264e', '#e89660', '#751b40'],
    mount(root, c) {
      const rows = c.words.length <= 4 ? c.words.map(w => [w]) : chunk(c.words, Math.ceil(c.words.length / 3));
      let k = 0;
      root.innerHTML = `<div class="fish fv">${
        rows.map((r, ri) => `<div class="frow ${ri === 0 ? 'it' : ''}">${
          r.map(w => {
            const g = glyphFor(w);
            return `<span class="w" data-k="${k++}">${ri === 0 ? `${esc(w)}${g}` : `${g}${esc(w)}`}</span>`;
          }).join(' ')
        }</div>`).join('')
      }</div>`;
      const els = [...root.querySelectorAll('.w')], st = stater(els);
      return { update: wf => { fisheyeLens(els, wf, 0.68, 0.64, 1.55); st(wf); } };
    }
  },

  // 5 & 6. CODESTYLE & CODESTYLE VISUAL — Blurred prev code, syntax-highlighted current line, glowing red block cursor
  ...[
    ['code', 'Codestyle', ['#0b1830', '#1d3b6e', '#a8362a', '#102446'], false],
    ['codev', 'Codestyle Visual', ['#201548', '#5b288f', '#b83d78', '#2c1c5e'], true]
  ].map(([id, name, pal, visual]) => ({
    id, name, cat: 'Motion scenes', pal,
    mount(root, c) {
      const tokenize = (ws, isCur) => {
        const out = [];
        const push = (str, cl) => { for (const ch of str) out.push([ch, cl]); };
        if (visual && isCur) {
          push('// ', 'cm');
          ws.forEach((w, k) => { push(w, k === ws.length - 1 ? 'hl' : 'fn'); if (k < ws.length - 1) push(' ', 'p'); });
          return out;
        }
        ws.forEach((w, k) => {
          if (k === ws.length - 1 && ws.length > 1) {
            push('(', 'p'); push(w, 'st'); push(')', 'p');
          } else {
            push(w, k === 0 ? 'kw' : 'fn');
            if (k < ws.length - 2) push('.', 'p');
          }
        });
        return out;
      };
      const renderChars = (arr, n = arr.length) => {
        let s = '', cl = null;
        for (let i = 0; i < n; i++) {
          const [ch, c2] = arr[i];
          if (c2 !== cl) { if (cl) s += '</span>'; s += `<span class="${c2}">`; cl = c2; }
          s += esc(ch);
        }
        return s + (cl ? '</span>' : '');
      };
      const prevs = c.prevs.slice(-2);
      const glyph = visual ? (c.words.map(glyphFor).find(Boolean) || `<i class="vg sun-ic">${SVG_GLYPHS.sun}</i>`) : '';
      root.innerHTML = `<div class="code ${visual ? 'cv' : ''}">
        ${prevs.map((p, idx) => `<div class="cl old" style="opacity:${idx === 0 ? 0.22 : 0.55};filter:blur(${idx === 0 ? 2 : 0.4}px)">${renderChars(tokenize(p.split(/\s+/), false))}</div>`).join('')}
        <div class="cl cur">${glyph}<span class="typed"></span><i class="caret"></i></div>
      </div>`;
      const arr = tokenize(c.words, true);
      const typed = root.querySelector('.typed');
      const lens = c.words.map(w => w.length + 1);
      const bounds = [0];
      lens.forEach(l => bounds.push(bounds[bounds.length - 1] + l));
      const totalChars = arr.length, totalWeight = bounds[bounds.length - 1] || 1;
      let lastN = -1;
      return {
        update: wf => {
          const wi = Math.floor(clamp(wf, 0, c.words.length));
          const fr = clamp(wf - wi, 0, 1);
          const posW = wf <= 0 ? 0 : bounds[Math.min(wi, c.words.length)] + (lens[wi] ? fr * lens[wi] : 0);
          const n = Math.max(1, Math.round(clamp(posW / totalWeight) * totalChars));
          if (n !== lastN) { lastN = n; typed.innerHTML = renderChars(arr, n); }
        }
      };
    }
  })),

  // 7. BRANCHES — Delicate glowing horizontal wave timeline with vertical/curved stems & glowing spark tip
  {
    id: 'branch', name: 'Branches', cat: 'Motion scenes',
    pal: ['#062418', '#0f5c39', '#3ca668', '#0b3824'],
    mount(root, c) {
      const n = c.words.length, s = c.i * 11;
      let d = 'M 60 310';
      const segs = 4;
      for (let k = 0; k < segs; k++) {
        const x0 = 60 + (880 / segs) * k;
        const x1 = 60 + (880 / segs) * (k + 1);
        const amp = 26 + rnd(s + k) * 34;
        const dir = k % 2 ? 1 : -1;
        d += ` C ${x0 + 75} ${310 + dir * amp}, ${x1 - 75} ${310 - dir * amp * 0.7}, ${x1} 310`;
      }
      root.innerHTML = `<svg class="scene branches" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">
        <path class="trunk-bg" d="${d}"/>
        <path class="trunk" d="${d}"/>
        <g class="nodes"></g>
        <circle class="spark-tip" r="5" cx="60" cy="310"/>
      </svg>`;
      const svg = root.querySelector('svg');
      const trunk = svg.querySelector('.trunk');
      const tip = svg.querySelector('.spark-tip');
      const g = svg.querySelector('.nodes');
      const L = trunk.getTotalLength();
      trunk.style.strokeDasharray = L;
      trunk.style.strokeDashoffset = L;

      const nodes = c.words.map((w, k) => {
        const at = L * (k + 0.8) / (n + 0.8);
        const p = trunk.getPointAtLength(at);
        const up = k % 2 === 0 ? -1 : 1;
        const stem = 58 + rnd(s + k * 5) * 78;
        const ex = p.x + (rnd(s + k * 3) - 0.5) * 44;
        const ey = p.y + up * stem;
        const el = document.createElementNS(NS, 'g');
        el.setAttribute('class', 'bn');
        el.innerHTML = `<path class="twig" d="M ${p.x.toFixed(1)} ${p.y.toFixed(1)} Q ${p.x.toFixed(1)} ${((p.y + ey) / 2).toFixed(1)}, ${ex.toFixed(1)} ${ey.toFixed(1)}" pathLength="1"/>
          <circle class="knot" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="2.8"/>
          <circle class="tip" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.6"/>
          <text x="${ex.toFixed(1)}" y="${(ey + (up > 0 ? 22 : -12)).toFixed(1)}" text-anchor="middle">${esc(w)}</text>`;
        g.appendChild(el);
        return el;
      });
      const st = stater(nodes);
      return {
        update: wf => {
          const r = clamp((wf + 0.5) / (n + 0.5));
          trunk.style.strokeDashoffset = (L * (1 - r)).toFixed(1);
          const pt = trunk.getPointAtLength(L * r);
          tip.setAttribute('cx', pt.x.toFixed(1));
          tip.setAttribute('cy', pt.y.toFixed(1));
          st(wf);
        }
      };
    }
  },

  // 8. WEB — Sculpted white geometric spider + delicate concentric cobweb + illuminated radial lyric strands
  {
    id: 'web', name: 'Web', cat: 'Motion scenes',
    pal: ['#2b1004', '#7a330c', '#c97a35', '#471b07'],
    mount(root, c) {
      const n = Math.max(c.words.length, 6), cx = 500, cy = 295, R = 215;
      const ang = k => -Math.PI / 2 + (k / n) * Math.PI * 2;
      const pt = (k, r) => [cx + Math.cos(ang(k)) * r, cy + Math.sin(ang(k)) * r];
      let rings = '';
      for (let r = 38; r <= R; r += 34) {
        const pts = [...Array(n)].map((_, k) => pt(k, r + (k % 2 ? 4 : -4)));
        let path = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
        for (let k = 0; k < n; k++) {
          const nxt = pts[(k + 1) % n];
          const mx = (pts[k][0] + nxt[0]) / 2 * 0.96 + cx * 0.04;
          const my = (pts[k][1] + nxt[1]) / 2 * 0.96 + cy * 0.04;
          path += ` Q ${mx.toFixed(1)} ${my.toFixed(1)}, ${nxt[0].toFixed(1)} ${nxt[1].toFixed(1)}`;
        }
        rings += `<path class="ring" d="${path}"/>`;
      }
      const strands = c.words.map((w, k) => {
        const idx = Math.round(k * (n / Math.max(c.words.length, 1)));
        const [x, y] = pt(idx, R);
        const [lx, ly] = pt(idx, R + 30);
        const ca = Math.cos(ang(idx));
        const anchor = Math.abs(ca) < 0.25 ? 'middle' : ca > 0 ? 'start' : 'end';
        return `<g class="st">
          <line x1="${cx}" y1="${cy}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" pathLength="1"/>
          <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3"/>
          <text x="${lx.toFixed(1)}" y="${(ly + 6).toFixed(1)}" text-anchor="${anchor}">${esc(w)}</text>
        </g>`;
      }).join('');

      // Detailed stylized white geometric spider (matches screenshot 1)
      const spiderSVG = `<g class="spider" style="transform:translate(${cx}px,${cy}px)">
        <line x1="0" y1="-295" x2="0" y2="-16" class="silk"/>
        <path class="leg" d="M-7 -6 L-28 -26 L-40 -52 M7 -6 L28 -26 L40 -52"/>
        <path class="leg" d="M-9 -1 L-36 -10 L-50 -24 M9 -1 L36 -10 L50 -24"/>
        <path class="leg" d="M-9 5 L-36 12 L-48 34 M9 5 L36 12 L48 34"/>
        <path class="leg" d="M-7 10 L-24 30 L-32 58 M7 10 L24 30 L32 58"/>
        <ellipse class="body" cx="0" cy="-11" rx="8" ry="10"/>
        <path class="body" d="M0 -2 C9 2, 11 18, 0 28 C-11 18, -9 2, 0 -2 Z"/>
      </g>`;

      root.innerHTML = `<svg class="scene web" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">
        <g class="rings">${rings}</g>${strands}${spiderSVG}
      </svg>`;
      const gs = [...root.querySelectorAll('.st')], st = stater(gs), sp = root.querySelector('.spider');
      return {
        update: wf => {
          const wi = st(wf);
          const sway = Math.sin(wf * 1.1) * 10;
          const bob = Math.cos(wf * 0.8) * 8;
          sp.style.transform = `translate(${(cx + sway).toFixed(1)}px,${(cy + bob).toFixed(1)}px)`;
          return wi;
        }
      };
    }
  },

  // 9. CONSTELLATION — Deep indigo starfield with twinkling 4-point star bursts & glowing vector paths
  {
    id: 'const', name: 'Constellation', cat: 'Motion scenes',
    pal: ['#0c0a26', '#2a2373', '#6859b8', '#15123d'],
    mount(root, c) {
      const n = c.words.length, s = c.i * 17;
      const pts = c.words.map((_, k) => {
        if (n === 1) return [500, 300];
        const x = 190 + (620 / (n - 1)) * k + (rnd(s + k * 3) - 0.5) * 48;
        const y = 300 + Math.sin(k * 1.45 + s) * 95 + (rnd(s + k * 7) - 0.5) * 55;
        return [x, y];
      });
      const dust = [...Array(36)].map((_, k) => `<circle class="dust" cx="${(rnd(k * 9) * 1000).toFixed(0)}" cy="${(rnd(k * 17) * 600).toFixed(0)}" r="${(0.6 + rnd(k) * 1.3).toFixed(1)}" opacity="${(0.2 + rnd(k * 5) * 0.55).toFixed(2)}"/>`).join('');
      const links = pts.slice(1).map((p, k) => `<line class="lk" x1="${pts[k][0].toFixed(1)}" y1="${pts[k][1].toFixed(1)}" x2="${p[0].toFixed(1)}" y2="${p[1].toFixed(1)}" pathLength="1"/>`).join('');
      const stars = pts.map(([x, y], k) => `<g class="star" style="transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px)">
        <circle class="halo" r="14"/>
        <path d="M0 -13 L2.6 -2.6 L13 0 L2.6 2.6 L0 13 L-2.6 2.6 L-13 0 L-2.6 -2.6Z"/>
        <text x="16" y="-14">${esc(c.words[k])}</text>
      </g>`).join('');
      root.innerHTML = `<svg class="scene cons" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet">${dust}${links}${stars}</svg>`;
      const lks = [...root.querySelectorAll('.lk')], st = stater([...root.querySelectorAll('.star')]);
      return {
        update: wf => {
          for (let k = 0; k < lks.length; k++) lks[k].style.strokeDashoffset = (1 - clamp(wf - k - 0.3)).toFixed(3);
          st(wf);
        }
      };
    }
  },

  // 10. NATIVE DESIGN — Authentic iOS Liquid Glass iMessage thread + rich location share card (zero emojis!)
  {
    id: 'msg', name: 'Native Design', cat: 'iPhone screens',
    pal: ['#061b3a', '#0f4c9c', '#38a1ff', '#0b2f61'],
    swap: 'instant',
    mount(root, c) {
      const prevs = c.prevs.slice(-2);
      const cardLine = prevs[0] || c.prevs[c.prevs.length - 1] || c.line;
      const midLine = prevs.length >= 2 ? prevs[1] : null;
      const initials = (c.artist || 'L').slice(0, 1).toUpperCase();
      root.innerHTML = `<div class="imsg-wrap">
        <div class="imsg-bar glass">
          <div class="imsg-av">${c.art ? `<img src="${esc(c.art)}">` : `<span>${esc(initials)}</span>`}</div>
          <div class="imsg-who"><b>${esc(c.artist || 'Lyrica')}</b><small>${esc(c.title || 'iMessage · Live')}</small></div>
          <div class="imsg-wave"><i></i><i></i><i></i></div>
        </div>
        <div class="imsg-loc">
          <div class="loc-map">
            <svg viewBox="0 0 340 92" preserveAspectRatio="xMidYMid slice">
              <rect width="340" height="92" fill="#0d1b2f"/>
              <path d="M-10 72 Q95 34 195 58 T350 26" stroke="#0a84ff" stroke-width="5.5" fill="none" stroke-linecap="round"/>
              <path d="M40 0 L125 92 M185 0 L245 92 M0 42 L340 52 M0 18 L340 24" stroke="rgba(255,255,255,.09)" stroke-width="2" fill="none"/>
              <circle cx="195" cy="56" r="12" fill="rgba(56,189,248,.28)"/>
              <circle cx="195" cy="56" r="5.5" fill="#38bdf8" stroke="#fff" stroke-width="2"/>
            </svg>
          </div>
          <div class="loc-body">
            <b>${esc(cardLine)}</b>
            <small><i class="vg loc-pin">${SVG_GLYPHS.pin}</i>${esc(c.artist || 'Live Session')}${c.title ? ' · ' + esc(c.title) : ''}</small>
          </div>
        </div>
        <div class="imsg-bubbles">
          ${midLine ? `<div class="ibub in">${esc(midLine)}</div>` : ''}
          <div class="ibub out cur">${spans(c.words)}</div>
          <div class="imsg-status">Delivered</div>
        </div>
      </div>`;
      const els = [...root.querySelectorAll('.ibub.cur .w')], st = stater(els);
      return { update: wf => st(wf) };
    }
  },

  // 11. NATIVE DESIGN MONEY — Dynamic Island ✓ Done pill + iridescent Apple Pay card (exact screenshot 2)
  {
    id: 'money', name: 'Native Design Money', cat: 'iPhone screens',
    pal: ['#042614', '#135c2e', '#46b868', '#0a3d1f'],
    mount(root, c) {
      const target = 12 + Math.floor(rnd(c.i + 7) * 95);
      root.innerHTML = `<div class="apay">
        <div class="apay-island"><span>✓</span> Done</div>
        <div class="apay-card">
          <div class="apay-bg" style="${c.art ? `background-image:url('${esc(c.art)}')` : ''}"></div>
          <div class="apay-sheen"></div>
          <div class="apay-top"><span class="apay-chip"></span><span class="apay-brand">Lyrica Pay</span></div>
          <div class="apay-foot">
            <div class="apay-line">${spans(c.words)}</div>
            <div class="apay-amt">$0</div>
          </div>
        </div>
      </div>`;
      const els = [...root.querySelectorAll('.apay-line .w')], st = stater(els), amt = root.querySelector('.apay-amt');
      let last = '';
      return {
        update: wf => {
          st(wf);
          const v = '$' + Math.max(1, Math.round(target * clamp((wf + 0.4) / Math.max(c.words.length, 1))));
          if (v !== last) amt.textContent = last = v;
        }
      };
    }
  },

  // 12. NATIVE DESIGN MAP — Dark 3D Apple Maps turn-by-turn navigation card (exact screenshot 2)
  {
    id: 'map', name: 'Native Design Map', cat: 'iPhone screens',
    pal: ['#0c1522', '#1d324d', '#496378', '#132236'],
    mount(root, c) {
      const s = c.i;
      const blocks = [...Array(55)].map((_, k) => `<rect class="mblk" x="${(rnd(k * 7 + 1) * 960).toFixed(0)}" y="${(rnd(k * 11 + 2) * 580).toFixed(0)}" width="${(26 + rnd(k * 3) * 58).toFixed(0)}" height="${(18 + rnd(k * 5) * 44).toFixed(0)}" rx="3"/>`).join('');
      const roads = [...Array(10)].map((_, k) => `<path class="mroad" d="M ${-40 + k * 115} -20 L ${60 + k * 115} 640"/>`).join('')
        + [...Array(7)].map((_, k) => `<path class="mroad" d="M -20 ${k * 98} L 1020 ${k * 98 + 30}"/>`).join('');
      root.innerHTML = `<div class="mapcard">
        <svg class="mapsvg" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid slice">
          <g class="mgrid">${blocks}${roads}</g>
          <path class="mroute-glow" d="M 290 610 L 340 430 L 390 290 L 620 290 L 665 395 L 745 385"/>
          <path class="mroute" d="M 290 610 L 340 430 L 390 290 L 620 290 L 665 395 L 745 385" pathLength="1"/>
          <circle class="mpin-ring" cx="745" cy="385" r="18"/>
          <circle class="mpin" cx="745" cy="385" r="9"/>
          <g class="mnav"><circle r="13"/><path d="M0 -7 L5.5 5 L0 2.5 L-5.5 5Z"/></g>
        </svg>
        <div class="mturn">
          <div class="marr">↰</div>
          <div><b>${spans(c.words)}</b><small>${30 + (s * 15) % 180} m · ${esc(c.artist || 'Main Ave')}</small></div>
        </div>
        <div class="meta-bar">
          <div><b>${1 + (s % 11)}:${String(12 + (s * 7) % 46).padStart(2, '0')}</b><small>arrival</small></div>
          <div><b>0:${String(4 + (s % 18)).padStart(2, '0')}</b><small>hrs</small></div>
          <div><b>${(1.2 + (s % 9) * 0.6).toFixed(1)}</b><small>km</small></div>
        </div>
      </div>`;
      const els = [...root.querySelectorAll('.mturn .w')], st = stater(els);
      const route = root.querySelector('.mroute'), nav = root.querySelector('.mnav');
      const tot = route.getTotalLength();
      return {
        update: wf => {
          st(wf);
          const p = clamp((wf + 0.2) / Math.max(c.words.length, 1));
          const q = route.getPointAtLength(tot * p);
          nav.setAttribute('transform', `translate(${q.x.toFixed(1)},${q.y.toFixed(1)})`);
        }
      };
    }
  },

  // 13. NATIVE DESIGN NOTIFICATIONS — Stacked translucent dark iOS Liquid Glass pills (crisp SVG icons, zero emojis!)
  {
    id: 'notif', name: 'Native Design Notifications', cat: 'iPhone screens',
    pal: ['#331454', '#7e2a66', '#c97d56', '#4a1b6e'],
    swap: 'instant',
    mount(root, c) {
      const prev = c.prevs[c.prevs.length - 1];
      const next = c.next;
      const mkIcon = (cls, gKey) => c.art && cls === 'ic-a'
        ? `<div class="n-ic ${cls}"><img src="${esc(c.art)}"></div>`
        : `<div class="n-ic ${cls}"><span class="n-svg">${SVG_GLYPHS[gKey]}</span></div>`;
      root.innerHTML = `<div class="nstack-wrap">
        ${prev ? `<div class="npill side top">${mkIcon('ic-p', 'note')}<div class="np-txt"><b>${esc(prev)}</b></div><span class="np-tm">1m</span></div>` : ''}
        <div class="npill main">${mkIcon('ic-a', 'spark')}<div class="np-txt"><b>${spans(c.words)}</b></div><span class="np-tm">now</span></div>
        ${next ? `<div class="npill side bot">${mkIcon('ic-g', 'chat')}<div class="np-txt"><b>${esc(next)}</b></div><span class="np-tm">next</span></div>` : ''}
      </div>`;
      const els = [...root.querySelectorAll('.npill.main .w')], st = stater(els);
      return { update: wf => st(wf) };
    }
  },

  // 14. APPLE SING — Fluid multi-line luminous karaoke with word-by-word lift & soft optical depth
  {
    id: 'sing', name: 'Apple Sing', cat: 'Kinetic type',
    pal: ['#1b1140', '#6d28d9', '#ec4899', '#1e1b4b'],
    swap: 'instant',
    mount(root, c) {
      const prev = c.prevs[c.prevs.length - 1] || '';
      const next1 = c.next || '';
      root.innerHTML = `<div class="sing-wrap">
        <div class="sing-l prev">${esc(prev)}</div>
        <div class="sing-l cur">${spans(c.words)}</div>
        <div class="sing-l next">${esc(next1)}</div>
      </div>`;
      const els = [...root.querySelectorAll('.sing-l.cur .w')];
      return {
        update: wf => {
          for (let k = 0; k < els.length; k++) {
            const p = clamp(wf - k, 0, 1);
            const active = wf >= k && wf < k + 1;
            els[k].style.opacity = (0.3 + 0.7 * p).toFixed(3);
            els[k].style.transform = active ? `translate3d(0,${(-4 * Math.sin(p * Math.PI)).toFixed(1)}px,0) scale(${(1 + 0.05 * Math.sin(p * Math.PI)).toFixed(3)})` : 'none';
            els[k].classList.toggle('sung', p >= 0.98);
            els[k].classList.toggle('now', active);
          }
        }
      };
    }
  },

  // 15. VINYL — Glossy spinning 3D vinyl record with real album artwork label + editorial synced lyrics
  {
    id: 'vinyl', name: 'Vinyl', cat: 'Motion scenes',
    pal: ['#1c1108', '#6b3216', '#d97706', '#2a180c'],
    swap: 'instant',
    mount(root, c) {
      root.innerHTML = `<div class="vinyl-stage">
        <div class="vdisc">
          <div class="vgrooves"></div>
          <div class="vgloss"></div>
          <div class="vlabel" style="${c.art ? `background-image:url('${esc(c.art)}')` : ''}"><i></i></div>
        </div>
        <div class="vtext">
          <div class="vmeta">${esc(c.artist || 'Lyrica')}${c.title ? ' · ' + esc(c.title) : ''}</div>
          <div class="vline">${spans(c.words)}</div>
          <div class="vnext">${esc(c.next || '')}</div>
        </div>
      </div>`;
      const els = [...root.querySelectorAll('.vline .w')], st = stater(els);
      return { update: wf => st(wf) };
    }
  },

  // 16. DYNAMIC ISLAND — Iconic iPhone Dynamic Island with rotating 3D vinyl disk, holographic sheen, reactive spectrum EQ & Liquid Glass lyric morph
  {
    id: 'island', name: 'Dynamic Island', cat: 'iPhone screens',
    pal: ['#070d1f', '#312e81', '#06b6d4', '#0b1120'],
    swap: 'instant',
    mount(root, c) {
      root.innerHTML = `<div class="di-wrap">
        <div class="di-capsule">
          <div class="di-disk-wrap">
            <div class="di-disk-halo"></div>
            <div class="di-disk">
              <div class="di-disk-grooves"></div>
              <div class="di-disk-sheen"></div>
              <div class="di-disk-label" style="${c.art ? `background-image:url('${esc(c.art)}')` : ''}"><i></i></div>
            </div>
          </div>
          <div class="di-info">
            <div class="di-badge"><span class="di-live-dot"></span>LIVE ACTIVITY</div>
            <b>${esc(c.title || 'Now Playing')}</b>
            <small>${esc(c.artist || 'Lyrica')}</small>
          </div>
          <div class="di-eq"><i></i><i></i><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="di-ribbon glass">
          <div class="di-ribbon-top">
            <span class="di-mini-disk"><span class="di-mini-core" style="${c.art ? `background-image:url('${esc(c.art)}')` : ''}"></span></span>
            <span class="di-track-tag">${esc(c.artist || 'Lyrica')} · ${esc(c.title || 'Live Sync')}</span>
            <span class="di-pill-wave"><i></i><i></i><i></i></span>
          </div>
          <div class="di-line">${spans(c.words)}</div>
          ${c.next ? `<div class="di-next">${esc(c.next)}</div>` : ''}
        </div>
      </div>`;
      const els = [...root.querySelectorAll('.di-line .w')], st = stater(els);
      return { update: wf => st(wf) };
    }
  }
];

// ---------- Inject Pure GPU-Composited CSS for all 13 Styles ----------
document.head.insertAdjacentHTML('beforeend', `<style>
.layer{
  position:absolute;inset:0;display:grid;place-items:center;
  font-size:calc(var(--fs) * 16px);
  transition:opacity .44s var(--ease),transform .56s var(--ease);
  will-change:opacity,transform;
}
.layer.enter{opacity:0;transform:translate3d(0,20px,0) scale(.97)}
.layer.leave{opacity:0;transform:translate3d(0,-22px,0) scale(1.02)}
.w{display:inline-block;color:var(--txt)}
.vg{display:inline-flex;align-items:center;justify-content:center;width:.78em;height:.78em;vertical-align:-.08em;margin:0 .14em;color:currentColor}
.vg svg{width:100%;height:100%}

.dots{display:inline-flex;gap:.4em}.dots i{width:.55em;height:.55em;border-radius:50%;background:var(--txt);animation:dt 1.2s infinite ease-in-out}.dots i:nth-child(2){animation-delay:.16s}.dots i:nth-child(3){animation-delay:.32s}
@keyframes dt{0%,80%,100%{opacity:.22;transform:scale(.75)}40%{opacity:1;transform:scale(1)}}

/* 1. SHIP */
.ship{perspective:1200px;display:grid;place-items:center;width:100%;height:100%}
.wall{transform-style:preserve-3d;animation:shipDrift 14s ease-in-out infinite alternate;font-weight:700;letter-spacing:-.04em;line-height:1.02;text-align:center}
@keyframes shipDrift{0%{transform:rotateY(-12deg) rotateX(5deg) translate3d(-10px,0,0)}100%{transform:rotateY(10deg) rotateX(-4deg) translate3d(10px,0,28px)}}
.srow{display:block;transform:translate3d(var(--ox,0),0,0)}
.ship .w{opacity:.24;transform:translate3d(0,.18em,0) scale(.94);transition:opacity .35s var(--ease),transform .5s var(--spring),background .22s,color .22s;padding:0 .12em;border-radius:.06em}
.ship .w.sung{opacity:.94;transform:none}
.ship .w.now{opacity:1;transform:rotate(-2deg) scale(1.05);background:var(--hi);color:#0b0d14;box-shadow:0 .1em .35em rgba(0,0,0,.35)}

/* 2. FISHEYE */
.fish{text-align:center;font-size:4.6em;font-weight:700;letter-spacing:-.04em;line-height:1.03;max-width:92%}
.frow{white-space:nowrap}
.fish .w{transform-origin:50% 55%;will-change:transform,opacity;margin:0 .06em;padding:0 .08em;border-radius:.1em;transition:background .2s,color .2s}
.fish .w.now{color:var(--hi);text-shadow:0 0 .45em rgba(255,255,255,.32)}
.nextl{font-size:.24em;font-weight:600;letter-spacing:-.01em;opacity:.42;margin-top:1.5em}

/* 3. VISUAL */
.vis{text-align:center;max-width:90%;display:flex;flex-direction:column;align-items:center;gap:.8em}
.v-ctx{font-size:1.15em;font-weight:600;opacity:.34;letter-spacing:-.01em;max-width:34em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.v-main{font-size:4.2em;font-weight:700;letter-spacing:-.035em;line-height:1.12}
.vis .w{opacity:.28;padding:0 .12em;border-radius:.1em;transition:opacity .3s,transform .45s var(--spring),background .22s,color .22s}
.vis .w.sung{opacity:.92}
.vis .w.now{opacity:1;transform:scale(1.08);color:var(--hi);text-shadow:0 0 .5em rgba(255,255,255,.35)}

/* 4. FISHEYE VISUAL */
.fv .frow.it{font-style:italic;font-weight:600}
.fv .w.now{background:var(--hi);color:#111;padding:.02em .16em;border-radius:.08em;text-shadow:none;box-shadow:0 .12em .35em rgba(0,0,0,.4)}

/* 5 & 6. CODESTYLE & CODESTYLE VISUAL */
.code{font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace;font-size:2.45em;text-align:left;min-width:52%;max-width:88%;display:flex;flex-direction:column;gap:.25em}
.cl{white-space:pre-wrap;line-height:1.42;display:flex;align-items:center;flex-wrap:wrap}
.cl.old{font-size:.76em}
.cl.cur{font-size:1.16em;font-weight:600}
.code .kw{color:#7dd3fc}.code .fn{color:#e2e8f0}.code .p{color:#94a3b8}.code .st{color:#f8fafc;font-weight:700}.code .cm{color:#c4b5fd}.code .hl{color:#ffffff}
.cv .kw{color:#f5d0fe}.cv .cm{color:#d8b4fe}
.sun-ic{color:#fb923c;filter:drop-shadow(0 0 10px rgba(251,146,60,.65));margin-right:.25em}
.caret{display:inline-block;width:.48em;height:1.05em;background:#ef4444;margin-left:.08em;border-radius:.06em;animation:blink 1s steps(2) infinite;box-shadow:0 0 14px rgba(239,68,68,.8)}
@keyframes blink{50%{opacity:0}}

/* 7. BRANCHES */
.scene{width:100%;height:100%}
.scene text{fill:var(--txt);font-family:var(--font);font-weight:600;font-size:calc(var(--fs) * 20px);opacity:0;transition:opacity .45s var(--ease)}
.branches .trunk-bg{fill:none;stroke:var(--sec);stroke-opacity:.16;stroke-width:1.4}
.branches .trunk{fill:none;stroke:var(--sec);stroke-opacity:.9;stroke-width:2;stroke-linecap:round}
.branches .spark-tip{fill:#fff;filter:drop-shadow(0 0 8px #fff)}
.branches .twig{fill:none;stroke:var(--sec);stroke-opacity:.48;stroke-width:1.15;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .55s var(--ease)}
.branches .knot,.branches .tip{fill:#fff;transform-box:fill-box;transform-origin:center;transform:scale(0);transition:transform .42s var(--spring)}
.bn.sung .twig,.bn.now .twig{stroke-dashoffset:0}
.bn.sung .knot,.bn.now .knot,.bn.sung .tip,.bn.now .tip{transform:scale(1)}
.bn.sung text{opacity:.58}.bn.now text{opacity:1;font-size:calc(var(--fs) * 25px);font-weight:700}
.bn.now .tip{transform:scale(1.65);fill:var(--hi)}

/* 8. WEB */
.web .ring{fill:none;stroke:var(--sec);stroke-opacity:.24;stroke-width:1}
.st line{stroke:var(--sec);stroke-width:1.2;stroke-opacity:.65;stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .65s var(--ease)}
.st circle{fill:#fff;transform-box:fill-box;transform-origin:center;transform:scale(0);transition:transform .4s var(--spring)}
.st.sung line,.st.now line{stroke-dashoffset:0}
.st.sung circle,.st.now circle{transform:scale(1)}
.st.sung text{opacity:.55}.st.now text{opacity:1;font-size:calc(var(--fs) * 26px);font-weight:700}
.spider{transition:transform .7s var(--ease)}
.spider .body{fill:#fff}.spider .leg{fill:none;stroke:#fff;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round}.spider .silk{stroke:rgba(255,255,255,.35);stroke-width:1.2}

/* 9. CONSTELLATION */
.dust{fill:#fff}
.lk{stroke:var(--sec);stroke-opacity:.5;stroke-width:1.2;stroke-dasharray:1;stroke-dashoffset:1}
.star .halo{fill:rgba(255,255,255,.14);opacity:0;transition:opacity .4s}
.star path{fill:#fff;transform:scale(.38);opacity:.38;transition:transform .5s var(--spring),opacity .35s}
.star.sung path{transform:scale(.72);opacity:.88}
.star.now path{transform:scale(1.22);opacity:1;fill:var(--hi)}
.star.now .halo{opacity:1}
.star.sung text{opacity:.52}.star.now text{opacity:1;font-size:calc(var(--fs) * 24px);font-weight:700}

/* 10. NATIVE DESIGN (Upgraded iOS iMessage) */
.imsg-wrap{width:min(31em,90%);display:flex;flex-direction:column;gap:.75em;font-family:-apple-system,"SF Pro Text","Segoe UI",sans-serif}
.imsg-bar{align-self:center;display:flex;align-items:center;gap:.65em;padding:.42em 1em .42em .48em;border-radius:999px;background:rgba(16,22,36,.68)}
.imsg-av{width:2.1em;height:2.1em;border-radius:50%;overflow:hidden;background:linear-gradient(135deg,#38bdf8,#6366f1);display:grid;place-items:center;font-weight:700;font-size:.9em}
.imsg-av img{width:100%;height:100%;object-fit:cover}
.imsg-who{text-align:left;line-height:1.15}.imsg-who b{display:block;font-size:.86em;font-weight:600}.imsg-who small{font-size:.7em;opacity:.6}
.imsg-wave{display:flex;gap:2.5px;align-items:center;height:14px;margin-left:.35em}.imsg-wave i{width:2.5px;border-radius:9px;background:#38bdf8;animation:eq 1s ease-in-out infinite}.imsg-wave i:nth-child(2){animation-delay:.2s}.imsg-wave i:nth-child(3){animation-delay:.4s}
@keyframes eq{0%,100%{height:4px}50%{height:14px}}
.imsg-loc{border-radius:1.3em;overflow:hidden;background:rgba(15,21,34,.86);box-shadow:0 16px 40px rgba(0,0,0,.46),inset 0 0 0 1px rgba(255,255,255,.12);text-align:left}
.loc-map{height:4.8em;background:#0d1b2f}.loc-map svg{width:100%;height:100%}
.loc-body{padding:.72em 1em}.loc-body b{display:block;font-size:1.02em;line-height:1.28;font-weight:600}.loc-body small{display:flex;align-items:center;gap:.25em;margin-top:.28em;font-size:.76em;opacity:.64}
.loc-pin{width:1em;height:1em;margin:0;color:#38bdf8}
.imsg-bubbles{display:flex;flex-direction:column;gap:.45em}
.ibub{max-width:86%;padding:.58em 1em;border-radius:1.25em;font-size:1.12em;font-weight:500;line-height:1.3;text-align:left}
.ibub.in{align-self:flex-start;border-bottom-left-radius:.35em;background:rgba(255,255,255,.15);backdrop-filter:blur(18px);box-shadow:inset 0 1px 0 rgba(255,255,255,.22);opacity:.82}
.ibub.out{align-self:flex-end;border-bottom-right-radius:.35em;background:linear-gradient(180deg,#309aff,#0a84ff);box-shadow:0 10px 26px rgba(10,132,255,.36),inset 0 1px 0 rgba(255,255,255,.35)}
.ibub.cur{animation:ibubIn .42s var(--spring) both}
.ibub .w{opacity:.38;transition:opacity .22s}.ibub .w.sung,.ibub .w.now{opacity:1}
.imsg-status{align-self:flex-end;font-size:.7em;opacity:.48;font-weight:600;margin-right:.4em}
@keyframes ibubIn{from{opacity:0;transform:translate3d(0,14px,0) scale(.9)}}

/* 11. NATIVE DESIGN MONEY (Apple Pay) */
.apay{display:flex;flex-direction:column;align-items:center;gap:1.1em;width:min(27em,84%);font-family:-apple-system,"SF Pro Display","Segoe UI",sans-serif}
.apay-island{display:inline-flex;align-items:center;gap:.45em;padding:.52em 1.8em;border-radius:999px;background:rgba(10,20,14,.78);color:#4ade80;font-weight:700;font-size:1.05em;box-shadow:inset 0 0 0 1.2px rgba(74,222,128,.45),0 10px 26px rgba(0,0,0,.4)}
.apay-card{position:relative;width:100%;aspect-ratio:1.62;border-radius:1.35em;overflow:hidden;padding:1.2em 1.35em;display:flex;flex-direction:column;justify-content:space-between;background:#161c24;box-shadow:0 20px 50px rgba(0,0,0,.55),inset 0 1px 1px rgba(255,255,255,.35),inset 0 0 0 1px rgba(255,255,255,.14)}
.apay-bg{position:absolute;inset:-18px;background:radial-gradient(circle at 25% 25%,#6366f1,transparent 55%),radial-gradient(circle at 80% 75%,#ec4899,transparent 55%),linear-gradient(135deg,#1e293b,#0f172a);background-size:cover;filter:blur(14px) saturate(1.4);opacity:.78}
.apay-sheen{position:absolute;inset:0;background:linear-gradient(125deg,rgba(255,255,255,.22) 0%,transparent 45%,rgba(255,255,255,.08) 100%)}
.apay-top,.apay-foot{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:flex-end;gap:1em}
.apay-chip{width:2.3em;height:1.65em;border-radius:.32em;background:linear-gradient(135deg,#e2e8f0,#94a3b8);opacity:.82}
.apay-brand{font-size:.82em;font-weight:700;opacity:.75;letter-spacing:.02em}
.apay-line{font-size:1.25em;font-weight:600;line-height:1.22;text-align:left}
.apay-line .w{opacity:.35;transition:opacity .25s}.apay-line .w.sung,.apay-line .w.now{opacity:1}
.apay-amt{font-size:1.45em;font-weight:700;font-variant-numeric:tabular-nums;opacity:.92;flex:none}

/* 12. NATIVE DESIGN MAP */
.mapcard{position:relative;width:min(46em,90%);aspect-ratio:16/10;border-radius:1.5em;overflow:hidden;background:#141d2b;box-shadow:0 24px 60px rgba(0,0,0,.55),inset 0 0 0 1px rgba(255,255,255,.14);font-family:-apple-system,"SF Pro Display","Segoe UI",sans-serif}
.mapsvg{position:absolute;inset:0;width:100%;height:100%}
.mblk{fill:#202d40}.mroad{stroke:#2f3f58;stroke-width:7;fill:none}
.mroute-glow{fill:none;stroke:#0a84ff;stroke-width:18;stroke-linecap:round;stroke-linejoin:round;opacity:.26}
.mroute{fill:none;stroke:#0a84ff;stroke-width:10;stroke-linecap:round;stroke-linejoin:round}
.mpin-ring{fill:rgba(255,69,58,.24)}.mpin{fill:#ff453a;stroke:#fff;stroke-width:3}
.mnav circle{fill:#fff}.mnav path{fill:#0a84ff}
.mturn{position:absolute;top:.9em;left:.9em;max-width:62%;border-radius:1.05em;padding:.75em 1.05em;display:flex;gap:.75em;align-items:center;background:rgba(15,19,28,.86);backdrop-filter:blur(18px);box-shadow:0 10px 28px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.14);text-align:left}
.marr{font-size:1.85em;font-weight:700;line-height:1}
.mturn b{display:block;font-size:1.1em;line-height:1.25;font-weight:700}.mturn small{display:block;opacity:.58;font-size:.76em;margin-top:.2em}
.mturn .w{opacity:.35;transition:opacity .25s}.mturn .w.sung,.mturn .w.now{opacity:1}
.meta-bar{position:absolute;bottom:.9em;left:.9em;border-radius:1em;padding:.55em 1.15em;display:flex;gap:1.5em;background:rgba(15,19,28,.86);backdrop-filter:blur(18px);box-shadow:0 10px 26px rgba(0,0,0,.42),inset 0 0 0 1px rgba(255,255,255,.12)}
.meta-bar b{display:block;font-size:1.05em;font-weight:700;font-variant-numeric:tabular-nums}.meta-bar small{display:block;font-size:.66em;opacity:.55;text-align:center}

/* 13. NATIVE DESIGN NOTIFICATIONS */
.nstack-wrap{width:min(33em,88%);display:flex;flex-direction:column;align-items:center;gap:.7em;font-family:-apple-system,"SF Pro Text","Segoe UI",sans-serif}
.npill{width:100%;border-radius:1.35em;padding:.8em 1.05em;display:flex;align-items:center;gap:.85em;background:rgba(22,18,30,.64);backdrop-filter:blur(22px);box-shadow:inset 0 1px 1px rgba(255,255,255,.28),inset 0 0 0 1px rgba(255,255,255,.12),0 14px 36px rgba(0,0,0,.38);text-align:left}
.npill.main{font-size:1.18em;padding:.95em 1.15em;background:rgba(28,22,36,.78);animation:npop .42s var(--spring) both}
.npill.side{width:92%;opacity:.58;transform:scale(.95)}
@keyframes npop{from{opacity:0;transform:translate3d(0,-14px,0) scale(.94)}}
.n-ic{width:2.35em;height:2.35em;border-radius:.62em;flex:none;display:grid;place-items:center;font-size:1em;font-weight:700;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,.3)}
.n-ic img{width:100%;height:100%;object-fit:cover}
.n-svg{width:1.15em;height:1.15em;display:grid;place-items:center;color:#fff}.n-svg svg{width:100%;height:100%}
.ic-a{background:linear-gradient(135deg,#ec4899,#8b5cf6)}.ic-p{background:linear-gradient(135deg,#6366f1,#a855f7)}.ic-g{background:linear-gradient(135deg,#22c55e,#16a34a)}
.np-txt{flex:1;min-width:0;line-height:1.28}.np-txt b{font-weight:600}
.np-tm{font-size:.76em;opacity:.48;flex:none;align-self:flex-start}
.npill.main .w{opacity:.32;transition:opacity .22s}.npill.main .w.sung,.npill.main .w.now{opacity:1}

/* 14. APPLE SING */
.sing-wrap{width:min(54em,86%);text-align:left;display:flex;flex-direction:column;gap:.55em}
.sing-l{font-weight:800;letter-spacing:-.035em;line-height:1.12;transition:opacity .45s var(--ease)}
.sing-l.prev{font-size:2.3em;opacity:.22;transform:translateY(-4px)}
.sing-l.cur{font-size:3.9em;line-height:1.08}
.sing-l.cur .w{opacity:.3;will-change:transform,opacity;transition:text-shadow .25s}
.sing-l.cur .w.now{color:var(--hi);text-shadow:0 0 .45em rgba(255,255,255,.45)}
.sing-l.cur .w.sung{opacity:1}
.sing-l.next{font-size:2.3em;opacity:.3;transform:translateY(4px)}

/* 15. VINYL */
.vinyl-stage{display:flex;align-items:center;gap:3.2em;max-width:88%;padding:0 2em}
.vdisc{position:relative;width:18em;height:18em;border-radius:50%;flex:none;background:radial-gradient(circle at center,#111 0%,#16161a 42%,#0a0a0d 100%);box-shadow:0 24px 60px rgba(0,0,0,.62),inset 0 0 0 1px rgba(255,255,255,.16);animation:vspin 9s linear infinite}
@keyframes vspin{to{transform:rotate(360deg)}}
.vgrooves{position:absolute;inset:8%;border-radius:50%;background:repeating-radial-gradient(circle at center,transparent 0 4px,rgba(255,255,255,.045) 4px 5.5px)}
.vgloss{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 30deg,rgba(255,255,255,.16),transparent 22%,transparent 48%,rgba(255,255,255,.12) 60%,transparent 82%)}
.vlabel{position:absolute;inset:33%;border-radius:50%;background:linear-gradient(135deg,#f97316,#ec4899,#8b5cf6);background-size:cover;background-position:center;box-shadow:inset 0 0 0 2px rgba(255,255,255,.25);display:grid;place-items:center}
.vlabel i{width:18%;height:18%;border-radius:50%;background:#0a0a0d;box-shadow:0 0 0 2px rgba(255,255,255,.35)}
.vtext{text-align:left;min-width:0;max-width:30em}
.vmeta{font-size:.95em;font-weight:600;opacity:.55;text-transform:uppercase;letter-spacing:.08em;margin-bottom:.65em}
.vline{font-size:3.1em;font-weight:800;letter-spacing:-.035em;line-height:1.1}
.vline .w{opacity:.28;transition:opacity .25s,color .25s}.vline .w.sung{opacity:.95}.vline .w.now{opacity:1;color:var(--hi)}
.vnext{font-size:1.2em;opacity:.38;margin-top:.75em;font-weight:500}

/* 16. DYNAMIC ISLAND — ROTATING DISK TOOLKIT */
.di-wrap{display:flex;flex-direction:column;align-items:center;gap:1.35em;width:min(40em,92%);font-family:-apple-system,"SF Pro Display","Segoe UI",sans-serif}
.di-capsule{position:relative;display:flex;align-items:center;gap:1.05em;padding:.65em 1.35em .65em .72em;border-radius:999px;background:radial-gradient(120% 180% at 20% 0%,#151824 0%,#05060a 58%,#000 100%);box-shadow:0 24px 64px rgba(0,0,0,.72),0 0 0 1px rgba(255,255,255,.16),inset 0 1px 1px rgba(255,255,255,.22);min-width:21.5em;max-width:96%;animation:diBreathe 3.6s ease-in-out infinite}
@keyframes diBreathe{0%,100%{transform:scale(1)}50%{transform:scale(1.018)}}
.di-disk-wrap{position:relative;width:3.75em;height:3.75em;flex:none;display:grid;place-items:center}
.di-disk-halo{position:absolute;inset:-.25em;border-radius:50%;background:conic-gradient(from 0deg,#38bdf8,#a855f7,#ec4899,#f59e0b,#38bdf8);filter:blur(9px);opacity:.62;animation:vspin 6s linear infinite}
.di-disk{position:relative;width:100%;height:100%;border-radius:50%;background:radial-gradient(circle at center,#111218 0%,#181a24 44%,#07080c 100%);box-shadow:0 6px 18px rgba(0,0,0,.8),inset 0 0 0 1.5px rgba(255,255,255,.22);animation:vspin 4.2s linear infinite;overflow:hidden}
.di-disk-grooves{position:absolute;inset:7%;border-radius:50%;background:repeating-radial-gradient(circle at center,transparent 0 2.2px,rgba(255,255,255,.08) 2.2px 3.1px)}
.di-disk-sheen{position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 25deg,rgba(255,255,255,.32),transparent 18%,transparent 48%,rgba(56,189,248,.28) 58%,rgba(236,72,153,.24) 66%,transparent 80%)}
.di-disk-label{position:absolute;inset:29%;border-radius:50%;background:linear-gradient(135deg,#06b6d4,#8b5cf6,#ec4899);background-size:cover;background-position:center;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.4),0 0 8px rgba(0,0,0,.6);display:grid;place-items:center}
.di-disk-label i{width:26%;height:26%;border-radius:50%;background:#05060a;box-shadow:0 0 0 1.5px rgba(255,255,255,.45)}
.di-info{flex:1;text-align:left;min-width:0;line-height:1.22}
.di-badge{display:inline-flex;align-items:center;gap:.38em;font-size:.58em;font-weight:700;letter-spacing:.12em;color:#7dd3fc;opacity:.92;margin-bottom:.22em}
.di-live-dot{width:.52em;height:.52em;border-radius:50%;background:#38bdf8;box-shadow:0 0 8px #38bdf8;animation:dt 1.4s infinite}
.di-info b{display:block;font-size:.98em;font-weight:700;letter-spacing:-.015em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.di-info small{font-size:.76em;opacity:.62;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:.08em}
.di-eq{display:flex;align-items:center;gap:3.5px;height:24px;flex:none;padding-left:.4em}
.di-eq i{width:3.2px;border-radius:99px;background:linear-gradient(180deg,#38bdf8,#a855f7,#ec4899);animation:eq 0.85s ease-in-out infinite}
.di-eq i:nth-child(2){animation-delay:.12s}.di-eq i:nth-child(3){animation-delay:.24s}.di-eq i:nth-child(4){animation-delay:.36s}.di-eq i:nth-child(5){animation-delay:.48s}.di-eq i:nth-child(6){animation-delay:.60s}
.di-ribbon{width:100%;border-radius:2.1em;padding:1.35em 1.85em 1.6em;text-align:center;background:linear-gradient(160deg,rgba(15,18,32,.66),rgba(9,11,22,.48));box-shadow:0 24px 64px rgba(0,0,0,.52),inset 0 1px 1px rgba(255,255,255,.32),inset 0 0 0 1px rgba(255,255,255,.14)}
.di-ribbon-top{display:flex;align-items:center;justify-content:center;gap:.65em;margin-bottom:.85em;opacity:.75}
.di-mini-disk{width:1.35em;height:1.35em;border-radius:50%;background:radial-gradient(circle,#1c1f2e,#06070c);box-shadow:inset 0 0 0 1px rgba(255,255,255,.28);display:grid;place-items:center;animation:vspin 3.5s linear infinite}
.di-mini-core{width:46%;height:46%;border-radius:50%;background:linear-gradient(135deg,#38bdf8,#ec4899);background-size:cover;background-position:center}
.di-track-tag{font-size:.78em;font-weight:600;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:24em}
.di-pill-wave{display:inline-flex;align-items:center;gap:2px;height:11px}.di-pill-wave i{width:2px;border-radius:99px;background:#7dd3fc;animation:eq .8s ease-in-out infinite}.di-pill-wave i:nth-child(2){animation-delay:.2s}.di-pill-wave i:nth-child(3){animation-delay:.4s}
.di-line{font-size:2.45em;font-weight:700;letter-spacing:-.035em;line-height:1.16}
.di-line .w{opacity:.28;transition:opacity .22s,transform .35s var(--spring),text-shadow .25s}.di-line .w.sung{opacity:.95}.di-line .w.now{opacity:1;color:var(--hi);transform:scale(1.06);text-shadow:0 0 .45em rgba(125,211,252,.55)}
.di-next{font-size:1.02em;opacity:.45;margin-top:.65em;font-weight:500}
</style>`);

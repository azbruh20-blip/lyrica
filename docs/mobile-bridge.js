/* Lyrica Mobile & Cross-Platform Bridge (iPhone · Android · PWA · Dynamic Island Toolkit) */
(() => {
  const isElectron = !!window.lyrica;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || window.innerWidth <= 820;

  if (isMobile) document.documentElement.classList.add('mobile');
  if (isIOS) document.documentElement.classList.add('ios');
  if (isAndroid) document.documentElement.classList.add('android');

  // Parse standard [mm:ss.xx] LRC into Lyrica line objects
  function parseLRC(lrc) {
    if (!lrc) return [];
    const lines = [];
    for (const raw of lrc.split(/\r?\n/)) {
      const m = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
      const text = raw.replace(/\[[^\]]+\]/g, '').trim();
      if (!m.length || !text) continue;
      for (const hit of m) {
        lines.push({ t: parseInt(hit[1], 10) * 60 + parseFloat(hit[2]), text });
      }
    }
    return lines.sort((a, b) => a.t - b.t);
  }

  // Native Capacitor plugins (when installed via iPhone .ipa or Android .apk)
  const capPlugins = () => window.Capacitor?.Plugins || {};

  // Provide full native-grade window.lyrica API on iPhone, Android, and Mobile Web PWA
  if (!isElectron) {
    let lastNativeTrack = null;

    // Listen for live Android MediaSession / NotificationListener broadcasts
    window.addEventListener('lyricaMediaUpdate', e => {
      if (e.detail) lastNativeTrack = e.detail;
    });

    window.lyrica = {
      platform: async () => (isIOS ? 'ios' : isAndroid ? 'android' : 'web'),
      sourceCount: async () => 27,
      nowPlaying: async () => {
        const p = capPlugins();
        if (p.LyricaMediaSync?.getNowPlaying) {
          try {
            const res = await p.LyricaMediaSync.getNowPlaying();
            if (res?.title) return res;
          } catch {}
        }
        return lastNativeTrack;
      },
      fetchLyrics: async (track) => {
        const title = (track?.title || '').trim();
        const artist = (track?.artist || '').trim();
        if (!title) return { totalSources: 27, best: null, alternatives: [] };
        const alts = [];
        try {
          const q = new URLSearchParams({ track_name: title, ...(artist ? { artist_name: artist } : {}) });
          const r = await fetch(`https://lrclib.net/api/search?${q.toString()}`);
          if (r.ok) {
            const arr = await r.json();
            for (const item of arr.slice(0, 6)) {
              if (item.syncedLyrics) {
                const lines = parseLRC(item.syncedLyrics);
                if (lines.length) alts.push({ source: 'LRCLIB Synced', lines, synced: true, wordTimed: false });
              } else if (item.plainLyrics) {
                const lines = item.plainLyrics.split(/\r?\n/).filter(Boolean).map((text, i) => ({ t: i * 3.5, text }));
                if (lines.length) alts.push({ source: 'LRCLIB Plain', lines, synced: false, wordTimed: false });
              }
            }
          }
        } catch {}
        alts.sort((a, b) => (b.synced ? 1 : 0) - (a.synced ? 1 : 0));
        return { totalSources: 27, best: alts[0] || null, alternatives: alts };
      },
      fetchArt: async (req) => {
        const q = `${req?.artist || ''} ${req?.title || ''}`.trim();
        if (!q) return null;
        try {
          const r = await fetch(`https://itunes.apple.com/search?media=music&limit=1&term=${encodeURIComponent(q)}`);
          if (r.ok) {
            const j = await r.json();
            const u = j.results?.[0]?.artworkUrl100;
            if (u) {
              const url = u.replace('100x100bb', '600x600bb');
              return { url, dataUrl: url };
            }
          }
        } catch {}
        return null;
      },
      mediaControl: async (action, target, value) => {
        const p = capPlugins();
        if (p.LyricaMediaSync?.control) {
          try { await p.LyricaMediaSync.control({ action, value }); } catch {}
        }
        return true;
      },
      openPermissions: async () => {
        const p = capPlugins();
        if (p.LyricaMediaSync?.openNotificationSettings) {
          try { await p.LyricaMediaSync.openNotificationSettings(); } catch {}
        }
        return true;
      },
      overlay: async () => false,
      syncOverlay: (payload) => {
        // Push live rotating-disk & lyric state to iOS ActivityKit Dynamic Island!
        const p = capPlugins();
        if (p.LyricaDynamicIsland?.update) {
          p.LyricaDynamicIsland.update({
            title: payload?.title || 'Lyrica',
            artist: payload?.artist || '',
            lyric: payload?.line || '',
            nextLyric: payload?.next || '',
            artUrl: payload?.art || '',
            playing: !!payload?.playing,
            progress: Number(payload?.progress || 0)
          }).catch(() => {});
        }
      },
      onOverlayState: () => {},
      onOverlayClosed: () => {},
      displays: async () => [],
      keepAwake: async (on) => {
        try {
          if (on && navigator.wakeLock) await navigator.wakeLock.request('screen');
        } catch {}
      },
      setFullscreen: async (on) => {
        try {
          if (on && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          else if (!on && document.fullscreenElement) await document.exitFullscreen();
        } catch {}
      }
    };
  }

  // ---------- Interactive Rotating-Disk Dynamic Island Toolkit (Floating Top Pill on iPhone / Android / Touch) ----------
  function mountFloatingIsland() {
    if (document.documentElement.classList.contains('overlay')) return;
    if (document.getElementById('lyricaDynamicIsland')) return;

    const host = document.createElement('div');
    host.id = 'lyricaDynamicIsland';
    host.className = 'ldi-host';
    host.innerHTML = `
      <div class="ldi-pill" id="ldiPill" role="button" aria-label="Lyrica Dynamic Island">
        <div class="ldi-compact">
          <div class="ldi-vinyl" id="ldiVinyl">
            <span class="ldi-v-ring"></span>
            <span class="ldi-v-grooves"></span>
            <span class="ldi-v-sheen"></span>
            <span class="ldi-v-label" id="ldiArt"><i></i></span>
          </div>
          <div class="ldi-ticker" id="ldiTicker">Lyrica · Tap to expand</div>
          <div class="ldi-bars"><i></i><i></i><i></i><i></i></div>
        </div>
        <div class="ldi-expanded">
          <div class="ldi-exp-row">
            <div class="ldi-vinyl lg" id="ldiVinylLg">
              <span class="ldi-v-ring"></span>
              <span class="ldi-v-grooves"></span>
              <span class="ldi-v-sheen"></span>
              <span class="ldi-v-label" id="ldiArtLg"><i></i></span>
            </div>
            <div class="ldi-exp-meta">
              <div class="ldi-exp-kicker">DYNAMIC ISLAND · LIVE</div>
              <b id="ldiTitle">Lyrica Preview</b>
              <span id="ldiArtist">Tap play or search any song</span>
            </div>
            <div class="ldi-bars lg"><i></i><i></i><i></i><i></i><i></i></div>
          </div>
          <div class="ldi-exp-lyric" id="ldiLyric">Every word, in perfect time.</div>
          <div class="ldi-exp-actions">
            <button type="button" id="ldiPrev" aria-label="Previous"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg></button>
            <button type="button" id="ldiPlay" aria-label="Play / Pause"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg></button>
            <button type="button" id="ldiNext" aria-label="Next"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z"/></svg></button>
            <button type="button" id="ldiStyleBtn" class="ldi-chip">Styles</button>
          </div>
        </div>
      </div>`;
    document.body.appendChild(host);

    const pill = document.getElementById('ldiPill');
    pill.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      pill.classList.toggle('open');
    });
    document.getElementById('ldiPrev').onclick = () => document.getElementById('prevBtn')?.click();
    document.getElementById('ldiPlay').onclick = () => document.getElementById('playBtn')?.click();
    document.getElementById('ldiNext').onclick = () => document.getElementById('nextBtn')?.click();
    document.getElementById('ldiStyleBtn').onclick = () => {
      pill.classList.remove('open');
      document.querySelector('#dock button[data-act="styles"]')?.click();
    };

    // Sync floating Rotating-Disk Dynamic Island pill smoothly with the active song & lyric DOM
    let lastArt = '';
    setInterval(() => {
      const title = document.getElementById('title')?.textContent?.trim();
      const artist = document.getElementById('artist')?.textContent?.trim();
      const art = document.getElementById('art')?.getAttribute('src') || '';
      const activeLine = document.querySelector('#lyrics .layer:not(.leave) .w.now')?.parentElement?.textContent?.trim()
        || document.querySelector('#lyrics .layer:not(.leave) .sing-l.cur')?.textContent?.trim()
        || document.querySelector('#lyrics .layer:not(.leave) .di-line')?.textContent?.trim()
        || document.querySelector('#lyrics .layer:not(.leave) .vline')?.textContent?.trim()
        || '';
      const playIco = document.getElementById('playIco')?.innerHTML || '';
      const isPlaying = playIco.includes('M6 5h4v14') || !!activeLine;

      if (title && title !== 'No song playing') document.getElementById('ldiTitle').textContent = title;
      if (artist) document.getElementById('ldiArtist').textContent = artist;
      if (activeLine) {
        document.getElementById('ldiTicker').textContent = activeLine;
        document.getElementById('ldiLyric').textContent = activeLine;
      }
      if (art && art !== lastArt) {
        lastArt = art;
        const bg = `url('${art.replace(/'/g, "\\'")}')`;
        document.getElementById('ldiArt').style.backgroundImage = bg;
        document.getElementById('ldiArtLg').style.backgroundImage = bg;
      }
      pill.classList.toggle('paused', !isPlaying);
      if (window.Capacitor?.Plugins?.LyricaDynamicIsland?.update && title && title !== 'No song playing') {
        window.Capacitor.Plugins.LyricaDynamicIsland.update({
          title, artist: artist || '', lyric: activeLine || '', artUrl: art, playing: isPlaying
        }).catch(() => {});
      }
    }, 300);

    // Swipe left/right on stage to switch styles smoothly on iPhone & Android
    let sx = 0, sy = 0;
    document.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      sx = e.touches[0].clientX; sy = e.touches[0].clientY;
    }, { passive: true });
    document.addEventListener('touchend', e => {
      if (!e.changedTouches.length || document.getElementById('styles')?.classList.contains('on')) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 72 && Math.abs(dy) < 55 && window.STYLES) {
        const tiles = [...document.querySelectorAll('#grid .tile')];
        const cur = tiles.findIndex(t => t.classList.contains('sel'));
        if (cur >= 0) {
          const next = (cur + (dx < 0 ? 1 : -1) + tiles.length) % tiles.length;
          tiles[next]?.click();
        }
      }
    }, { passive: true });
  }

  // Register PWA service worker when served over HTTPS
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountFloatingIsland);
  else mountFloatingIsland();
})();

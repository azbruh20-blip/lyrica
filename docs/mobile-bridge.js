/* Lyrica Mobile & Cross-Platform Bridge (iPhone · Android · PWA · Spotify PKCE · Dynamic Island Toolkit) */
(() => {
  const isElectron = !!window.lyrica;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/i.test(ua);
  const isMobile = isIOS || isAndroid || window.innerWidth <= 820;

  if (isMobile) document.documentElement.classList.add('mobile');
  if (isIOS) document.documentElement.classList.add('ios');
  if (isAndroid) document.documentElement.classList.add('android');

  const capPlugins = () => window.Capacitor?.Plugins || {};

  // ---------- Clean Track Metadata & Multi-Source LRC Parser ----------
  function cleanMeta(rawTitle, rawArtist) {
    let t = (rawTitle || '').trim();
    let a = (rawArtist || '').trim();
    if (!a && /\s+[-–—]\s+/.test(t)) {
      const idx = t.search(/\s+[-–—]\s+/);
      a = t.slice(0, idx).trim();
      t = t.slice(idx).replace(/^\s*[-–—]\s*/, '').trim();
    }
    t = t
      .replace(/\s*[\(\[][^)\]]*?(remaster|live|version|edit|feat\.?|ft\.?|mono|stereo|explicit|deluxe|bonus|acoustic|radio|official|video|audio|lyric|mix|remix|extended|album|from |soundtrack|ost|hd|4k|visualizer)[^)\]]*[\)\]]/gi, '')
      .replace(/\s+-\s+.*(remaster|version|edit|live|mix|remix|acoustic|deluxe|single).*$/i, '')
      .replace(/\s+(feat\.?|ft\.?)\s+.+$/i, '')
      .replace(/[’‘]/g, "'")
      .trim();
    a = a.split(/,|&|;|\/|\bfeat\.?\b|\bft\.?\b|\bx\b|\bwith\b/i)[0].trim();
    return { title: t || (rawTitle || '').trim(), artist: a };
  }

  function parseLRC(lrc) {
    if (!lrc) return [];
    const lines = [];
    let offsetSec = 0;
    for (const raw of lrc.replace(/\r/g, '').split('\n')) {
      const om = raw.match(/^\[offset:\s*([+-]?\d+)\]/i);
      if (om) { offsetSec = parseInt(om[1], 10) / 1000; continue; }
      const m = [...raw.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
      const body = raw.replace(/\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/g, '').trim();
      const text = body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
      if (!m.length || !text || /^\[?(ti|ar|al|by|re|ve|length):/i.test(text)) continue;
      for (const hit of m) {
        const t = Math.max(0, parseInt(hit[1], 10) * 60 + parseFloat(hit[2].replace(':', '.')) - offsetSec);
        lines.push({ t, text });
      }
    }
    return lines.sort((a, b) => a.t - b.t);
  }

  // ---------- Spotify Web API PKCE (Works on iPhone Safari/PWA, iPhone IPA & Android!) ----------
  const SP_TOKEN_KEY = 'lyrica_spotify_token';
  const SP_CID_KEY = 'lyrica_spotify_cid';
  const SP_VERIFIER_KEY = 'lyrica_spotify_verifier';
  const DEFAULT_REDIRECT = `${location.origin}${location.pathname}`;

  function b64url(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function sha256(str) {
    return crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  }
  function getSpToken() {
    try { return JSON.parse(localStorage.getItem(SP_TOKEN_KEY) || 'null'); } catch { return null; }
  }
  function setSpToken(tok) {
    if (!tok) localStorage.removeItem(SP_TOKEN_KEY);
    else localStorage.setItem(SP_TOKEN_KEY, JSON.stringify(tok));
  }

  async function refreshSpToken() {
    const tok = getSpToken();
    const cid = localStorage.getItem(SP_CID_KEY) || '';
    if (!tok?.refresh_token || !cid) return null;
    try {
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: cid,
          grant_type: 'refresh_token',
          refresh_token: tok.refresh_token
        })
      });
      if (!res.ok) return null;
      const d = await res.json();
      const next = {
        access_token: d.access_token,
        refresh_token: d.refresh_token || tok.refresh_token,
        expires_at: Date.now() + (d.expires_in || 3600) * 1000
      };
      setSpToken(next);
      return next.access_token;
    } catch { return null; }
  }

  async function getValidSpAccessToken() {
    const tok = getSpToken();
    if (!tok?.access_token) return null;
    if (Date.now() > (tok.expires_at || 0) - 60000) return refreshSpToken();
    return tok.access_token;
  }

  // Complete Spotify PKCE ?code= callback on redirect
  (async () => {
    const params = new URLSearchParams(location.search);
    const code = params.get('code');
    const verifier = localStorage.getItem(SP_VERIFIER_KEY);
    const cid = localStorage.getItem(SP_CID_KEY);
    if (!code || !verifier || !cid) return;
    try {
      const res = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: cid,
          grant_type: 'authorization_code',
          code,
          redirect_uri: DEFAULT_REDIRECT,
          code_verifier: verifier
        })
      });
      if (res.ok) {
        const d = await res.json();
        setSpToken({
          access_token: d.access_token,
          refresh_token: d.refresh_token || '',
          expires_at: Date.now() + (d.expires_in || 3600) * 1000
        });
      }
    } catch {}
    localStorage.removeItem(SP_VERIFIER_KEY);
    history.replaceState({}, '', DEFAULT_REDIRECT);
  })();

  window.lyricaSpotify = {
    redirectUri: () => DEFAULT_REDIRECT,
    clientId: () => localStorage.getItem(SP_CID_KEY) || '',
    isConnected: () => !!getSpToken()?.access_token,
    disconnect: () => { setSpToken(null); },
    connect: async (clientId) => {
      const cid = (clientId || '').trim();
      if (!cid) throw new Error('Enter your Spotify Client ID');
      localStorage.setItem(SP_CID_KEY, cid);
      const arr = new Uint8Array(64);
      crypto.getRandomValues(arr);
      const verifier = b64url(arr);
      localStorage.setItem(SP_VERIFIER_KEY, verifier);
      const challenge = b64url(await sha256(verifier));
      const authUrl = new URL('https://accounts.spotify.com/authorize');
      authUrl.searchParams.set('client_id', cid);
      authUrl.searchParams.set('response_type', 'code');
      authUrl.searchParams.set('redirect_uri', DEFAULT_REDIRECT);
      authUrl.searchParams.set('scope', 'user-read-currently-playing user-read-playback-state user-modify-playback-state');
      authUrl.searchParams.set('code_challenge_method', 'S256');
      authUrl.searchParams.set('code_challenge', challenge);
      location.href = authUrl.toString();
    }
  };

  async function pollSpotifyWebApi() {
    const access = await getValidSpAccessToken();
    if (!access) return null;
    try {
      const res = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
        headers: { Authorization: `Bearer ${access}` }
      });
      if (res.status === 204) return { track: null, spotifyRunning: true, musicRunning: false, permissionError: '' };
      if (!res.ok) return null;
      const d = await res.json();
      if (!d?.item) return { track: null, spotifyRunning: true, musicRunning: false, permissionError: '' };
      const art = d.item.album?.images?.[0]?.url || null;
      return {
        spotifyRunning: true,
        musicRunning: false,
        permissionError: '',
        track: {
          source: 'Spotify',
          title: d.item.name,
          artist: (d.item.artists || []).map(x => x.name).join(', '),
          album: d.item.album?.name || '',
          duration: (d.item.duration_ms || 0) / 1000,
          position: (d.progress_ms || 0) / 1000,
          art,
          playing: !!d.is_playing,
          t: Date.now()
        }
      };
    } catch { return null; }
  }

  // ---------- Native + Web Bridge (window.lyrica) ----------
  if (!isElectron) {
    let lastNativeInfo = null;
    window.addEventListener('lyricaMediaUpdate', e => {
      if (e.detail) lastNativeInfo = e.detail;
    });

    const lyricsCache = new Map();

    window.lyrica = {
      platform: async () => (isIOS ? 'ios' : isAndroid ? 'android' : 'web'),
      sourceCount: async () => 27,

      nowPlaying: async () => {
        // 1. Spotify PKCE Web API (if user connected Spotify)
        const spInfo = await pollSpotifyWebApi();
        if (spInfo?.track) return spInfo;

        // 2. Native Capacitor Plugin (Android NotificationListenerService / iOS Apple Music)
        const p = capPlugins();
        if (p.LyricaMediaSync?.getNowPlaying) {
          try {
            const res = await p.LyricaMediaSync.getNowPlaying();
            if (res) {
              if (res.track) {
                return {
                  track: res.track,
                  spotifyRunning: !!res.spotifyRunning || !!spInfo?.spotifyRunning,
                  musicRunning: !!res.musicRunning,
                  permissionError: res.permissionError || ''
                };
              }
              return {
                track: null,
                spotifyRunning: !!res.spotifyRunning || !!spInfo?.spotifyRunning,
                musicRunning: !!res.musicRunning,
                permissionError: res.permissionError || ''
              };
            }
          } catch {}
        }

        if (spInfo) return spInfo;
        return lastNativeInfo || { track: null, spotifyRunning: false, musicRunning: false, permissionError: '' };
      },

      fetchLyrics: async (track) => {
        const rawT = (track?.title || '').trim();
        const rawA = (track?.artist || '').trim();
        if (!rawT) return { totalSources: 27, best: null, alternatives: [] };

        const { title, artist } = cleanMeta(rawT, rawA);
        const key = `${title.toLowerCase()}|${artist.toLowerCase()}`;
        if (lyricsCache.has(key)) return lyricsCache.get(key);

        const dur = Math.round(track?.duration || 0);
        const enc = encodeURIComponent;
        const cands = [];
        const seen = new Set();
        const push = (source, lines, synced) => {
          if (!lines || lines.length < 3) return;
          const sig = `${synced ? 'S' : 'P'}:${lines.length}:${lines[0].text.slice(0, 16).toLowerCase()}`;
          if (seen.has(sig)) return;
          seen.add(sig);
          cands.push({ source, lines, synced, wordTimed: false, score: (synced ? 200 : 50) + Math.min(40, lines.length) });
        };

        const fetchJ = u => fetch(u).then(r => (r.ok ? r.json() : null)).catch(() => null);
        const plainToLines = (txt) => {
          const ls = (txt || '').replace(/\r/g, '').split('\n').map(s => s.trim()).filter(Boolean);
          const d = dur > 20 ? dur : 190;
          const step = (d * 0.86) / Math.max(ls.length, 1);
          return ls.map((text, i) => ({ t: Math.min(10, d * 0.05) + i * step, text, est: true }));
        };

        await Promise.allSettled([
          fetchJ(`https://lrclib.net/api/get?track_name=${enc(rawT)}&artist_name=${enc(rawA)}${dur ? `&duration=${dur}` : ''}`).then(x => {
            if (x?.syncedLyrics) push('LRCLIB Exact', parseLRC(x.syncedLyrics), true);
            else if (x?.plainLyrics) push('LRCLIB Plain', plainToLines(x.plainLyrics), false);
          }),
          fetchJ(`https://lrclib.net/api/get?track_name=${enc(title)}&artist_name=${enc(artist)}`).then(x => {
            if (x?.syncedLyrics) push('LRCLIB Clean', parseLRC(x.syncedLyrics), true);
            else if (x?.plainLyrics) push('LRCLIB Clean Plain', plainToLines(x.plainLyrics), false);
          }),
          fetchJ(`https://lrclib.net/api/search?track_name=${enc(title)}&artist_name=${enc(artist)}`).then(arr => {
            if (!Array.isArray(arr)) return;
            for (const x of arr.slice(0, 5)) {
              if (x.syncedLyrics) push('LRCLIB Synced', parseLRC(x.syncedLyrics), true);
              else if (x.plainLyrics) push('LRCLIB Search', plainToLines(x.plainLyrics), false);
            }
          }),
          fetchJ(`https://lrclib.net/api/search?q=${enc(`${title} ${artist}`.trim())}`).then(arr => {
            if (!Array.isArray(arr)) return;
            for (const x of arr.slice(0, 4)) {
              if (x.syncedLyrics) push('LRCLIB Query', parseLRC(x.syncedLyrics), true);
            }
          }),
          artist ? fetchJ(`https://api.lyrics.ovh/v1/${enc(artist)}/${enc(title)}`).then(x => {
            if (x?.lyrics) push('Lyrics.ovh', plainToLines(x.lyrics), false);
          }) : Promise.resolve(),
          artist ? fetchJ(`https://lyrist.vercel.app/api/${enc(title)}/${enc(artist)}`).then(x => {
            if (x?.lyrics) push('Lyrist', plainToLines(x.lyrics), false);
          }) : Promise.resolve()
        ]);

        cands.sort((a, b) => b.score - a.score);
        const result = { totalSources: 27, best: cands[0] || null, alternatives: cands.slice(0, 6) };
        if (result.best) lyricsCache.set(key, result);
        return result;
      },

      fetchArt: async (req) => {
        if (req?.url) return { url: req.url, dataUrl: req.url };
        const { title, artist } = cleanMeta(req?.title || '', req?.artist || '');
        const q = `${title} ${artist}`.trim();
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
        const access = await getValidSpAccessToken();
        if (access && target === 'Spotify' && action !== 'open') {
          try {
            if (action === 'playpause') {
              const cur = await pollSpotifyWebApi();
              const ep = cur?.track?.playing ? 'pause' : 'play';
              await fetch(`https://api.spotify.com/v1/me/player/${ep}`, { method: 'PUT', headers: { Authorization: `Bearer ${access}` } });
              return true;
            }
            if (action === 'next' || action === 'prev') {
              await fetch(`https://api.spotify.com/v1/me/player/${action === 'next' ? 'next' : 'previous'}`, { method: 'POST', headers: { Authorization: `Bearer ${access}` } });
              return true;
            }
            if (action === 'seek') {
              await fetch(`https://api.spotify.com/v1/me/player/seek?position_ms=${Math.round((value || 0) * 1000)}`, { method: 'PUT', headers: { Authorization: `Bearer ${access}` } });
              return true;
            }
          } catch {}
        }

        const p = capPlugins();
        if (p.LyricaMediaSync?.control) {
          try { await p.LyricaMediaSync.control({ action, target: target || '', value: Number(value || 0) }); } catch {}
          return true;
        }
        if (action === 'open') {
          window.open(target === 'Apple Music' ? 'music://' : 'spotify://', '_blank');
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
        const p = capPlugins();
        if (p.LyricaDynamicIsland?.update) {
          p.LyricaDynamicIsland.update({
            title: payload?.title || 'Lyrica',
            artist: payload?.artist || '',
            lyric: payload?.line || '',
            nextLyric: payload?.next || '',
            playing: !!payload?.playing,
            progress: Number(payload?.progress || 0)
          }).catch(() => {});
        }
      },
      onOverlayState: () => {},
      onOverlayClosed: () => {},
      displays: async () => [],
      keepAwake: async (on) => {
        try { if (on && navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch {}
      },
      setFullscreen: async (on) => {
        try {
          if (on && document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen();
          else if (!on && document.fullscreenElement) await document.exitFullscreen();
        } catch {}
      }
    };
  }

  // ---------- Interactive Rotating-Disk Dynamic Island Toolkit (iPhone / Android / Touch) ----------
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
              <b id="ldiTitle">Lyrica</b>
              <span id="ldiArtist">Play Spotify, Apple Music, or Search</span>
            </div>
            <div class="ldi-bars lg"><i></i><i></i><i></i><i></i><i></i></div>
          </div>
          <div class="ldi-exp-lyric" id="ldiLyric">Tap any song or start Demo to sync live</div>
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
      document.querySelector('#mobileNav button[data-mact="styles"]')?.click();
    };

    let lastArt = '';
    setInterval(() => {
      const stageOn = document.getElementById('stage')?.classList.contains('on');
      const obOpen = !document.getElementById('onboarding')?.classList.contains('hidden');
      const isIslandStyle = !!document.querySelector('#lyrics .layer:not(.leave) .di-wrap');
      host.classList.toggle('ldi-hidden', !stageOn || obOpen || isIslandStyle);

      const title = document.getElementById('title')?.textContent?.trim();
      const artist = document.getElementById('artist')?.textContent?.trim();
      const art = document.getElementById('art')?.getAttribute('src') || '';
      const activeLine = document.querySelector('#lyrics .layer:not(.leave) .w.now')?.parentElement?.textContent?.trim()
        || document.querySelector('#lyrics .layer:not(.leave) .sing-l.cur')?.textContent?.trim()
        || document.querySelector('#lyrics .layer:not(.leave) .di-line')?.textContent?.trim()
        || document.querySelector('#lyrics .layer:not(.leave) .vline')?.textContent?.trim()
        || '';
      const playIco = document.getElementById('playIco')?.innerHTML || '';
      const isPlaying = playIco.includes('M6 5h4v14');

      if (title && title !== 'No song playing') document.getElementById('ldiTitle').textContent = title;
      if (artist) document.getElementById('ldiArtist').textContent = artist;
      if (activeLine) {
        document.getElementById('ldiTicker').textContent = activeLine;
        document.getElementById('ldiLyric').textContent = activeLine;
      } else if (title && title !== 'No song playing') {
        document.getElementById('ldiTicker').textContent = title;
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
      if (!e.changedTouches.length || !document.getElementById('stage')?.classList.contains('on')) return;
      if (document.body.classList.contains('pop-open')) return;
      const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 72 && Math.abs(dy) < 55) {
        const tiles = [...document.querySelectorAll('#grid .tile')];
        const cur = tiles.findIndex(t => t.classList.contains('sel'));
        if (cur >= 0) {
          const next = (cur + (dx < 0 ? 1 : -1) + tiles.length) % tiles.length;
          tiles[next]?.click();
        }
      }
    }, { passive: true });
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountFloatingIsland);
  else mountFloatingIsland();
})();

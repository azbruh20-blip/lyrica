// Lyrica Main-Process Multi-Source Lyrics Engine (Zero CORS, 24+ sources & web search fallback)
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const enc = encodeURIComponent;

function cleanTitle(s) {
  return (s || '')
    .replace(/\s*[\(\[][^)\]]*?(remaster|live|version|edit|feat\.?|ft\.?|mono|stereo|explicit|deluxe|bonus|acoustic|radio|official|video|audio|lyric|mix|remix|extended|album|from |soundtrack|ost|hd|4k|visualizer)[^)\]]*[\)\]]/gi, '')
    .replace(/\s+-\s+.*(remaster|version|edit|live|mix|remix|acoustic|deluxe|single).*$/i, '')
    .replace(/\s+(feat\.?|ft\.?)\s+.+$/i, '')
    .replace(/[’‘]/g, "'")
    .trim();
}
function mainArtist(a) {
  return (a || '').split(/,|&|;|\/|\bfeat\.?\b|\bft\.?\b|\bx\b|\bwith\b/i)[0].trim();
}
const slug = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const dashSlug = s => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

async function fetchWithTimeout(url, opts = {}, ms = 4800) {
  const ctrl = new AbortController();
  const id = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      ...opts,
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', ...(opts.headers || {}) }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(id);
  }
}
const getJSON = (url, opts, ms) => fetchWithTimeout(url, opts, ms).then(r => r.json());
const getText = (url, opts, ms) => fetchWithTimeout(url, opts, ms).then(r => r.text());

const ts = (m, s) => (+m) * 60 + parseFloat(String(s).replace(':', '.'));

function regroupWords(chunks) {
  const out = [];
  let cur = null;
  for (const c of chunks) {
    const parts = c.w.split(/(\s+)/);
    for (const p of parts) {
      if (!p) continue;
      if (/^\s+$/.test(p)) { cur = null; continue; }
      if (cur) { cur.w += p; cur.e = Math.max(cur.e, c.e); }
      else { cur = { w: p, t: c.t, e: c.e }; out.push(cur); }
    }
    if (/\s$/.test(c.w)) cur = null;
  }
  return out.length ? out : null;
}

function parseYRC(txt) {
  const out = [];
  for (const line of (txt || '').split('\n')) {
    const h = line.match(/^\[(\d+),(\d+)\]/);
    if (!h) continue;
    const raw = [...line.matchAll(/\((\d+),(\d+),\d+\)([^(]*)/g)].map(m => ({
      w: m[3], t: +m[1] / 1000, e: (+m[1] + +m[2]) / 1000
    }));
    const text = raw.map(w => w.w).join('').replace(/\s+/g, ' ').trim();
    if (text && !/^(\[|\(|作词|作曲|编曲|制作人)/.test(text)) {
      out.push({ t: +h[1] / 1000, e: (+h[1] + +h[2]) / 1000, text, words: regroupWords(raw) });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

function parseLRC(txt) {
  const out = [];
  let offsetSec = 0;
  for (const rawLine of (txt || '').replace(/\r/g, '').split('\n')) {
    const om = rawLine.match(/^\[offset:\s*([+-]?\d+)\]/i);
    if (om) { offsetSec = parseInt(om[1], 10) / 1000; continue; }
    const tags = [...rawLine.matchAll(/\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g)];
    if (!tags.length) continue;
    const body = rawLine.replace(/\[\d{1,3}:\d{1,2}(?:[.:]\d{1,3})?\]/g, '').trim();
    const wt = [...body.matchAll(/<(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)>\s*([^<]*)/g)];
    const text = body.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
    if (!text || /^(\[?(ti|ar|al|by|re|ve|length):|作词\s*[:：]|作曲\s*[:：])/i.test(text)) continue;
    let words = null;
    if (wt.length > 1) {
      words = wt.filter(m => m[3].trim()).map(m => ({ w: m[3].trim(), t: Math.max(0, ts(m[1], m[2]) - offsetSec) }));
      words.forEach((w, k) => { w.e = words[k + 1]?.t ?? (w.t + 0.55); });
    }
    for (const t of tags) {
      out.push({ t: Math.max(0, ts(t[1], t[2]) - offsetSec), text, words });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

function plainToLines(txt, dur) {
  const clean = (txt || '').replace(/\r/g, '')
    .replace(/\[[^\]]*(verse|chorus|bridge|intro|outro|hook|pre-chorus|refrain|instrumental)[^\]]*\]/gi, '')
    .split('\n').map(s => s.trim()).filter(s => s && !/^paroles de la chanson/i.test(s) && !/embed$/i.test(s));
  if (clean.length < 3) return [];
  const d = dur && dur > 20 ? dur : 190;
  const start = Math.min(12, d * 0.06);
  const step = (d * 0.86) / clean.length;
  return clean.map((text, i) => ({ t: start + i * step, text, est: true }));
}

function decodeHtml(s) {
  return (s || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
}

function pickBestLrcItem(arr, dur, artist) {
  if (!Array.isArray(arr) || !arr.length) return null;
  const aLow = (artist || '').toLowerCase();
  const scored = arr.map(x => {
    let sc = 0;
    if (x.syncedLyrics) sc += 100;
    else if (x.plainLyrics) sc += 20;
    if (dur && x.duration) {
      const diff = Math.abs(x.duration - dur);
      if (diff <= 2.5) sc += 40;
      else if (diff <= 6) sc += 20;
      else if (diff > 20) sc -= 30;
    }
    if (aLow && (x.artistName || '').toLowerCase().includes(aLow)) sc += 25;
    return { x, sc };
  }).sort((a, b) => b.sc - a.sc);
  const best = scored[0]?.x;
  return best && (best.syncedLyrics || best.plainLyrics) ? { synced: best.syncedLyrics, plain: best.plainLyrics } : null;
}

// Musixmatch anonymous desktop token helper (cached)
let mxmToken = null, mxmAt = 0;
async function getMxmToken() {
  if (mxmToken && Date.now() - mxmAt < 25 * 60 * 1000) return mxmToken;
  const r = await getJSON('https://apic-desktop.musixmatch.com/ws/1.1/token.get?app_id=web-desktop-app-v1.0', {
    headers: { Cookie: 'x-mxm-token-guid=' }
  }, 4000);
  const tok = r?.message?.body?.user_token;
  if (tok && tok !== 'UpgradeOnlyUpgradeOnlyUpgradeOnlyUpgradeOnly') {
    mxmToken = tok; mxmAt = Date.now();
    return tok;
  }
  throw new Error('no mxm token');
}

// Build 24+ independent sources / endpoints / web search fallbacks
function buildSources(T, A, AL, D) {
  const t = cleanTitle(T) || T;
  const a = mainArtist(A) || A;
  const dur = Math.round(D || 0);
  const lr = r => r && (r.syncedLyrics || r.plainLyrics) ? { synced: r.syncedLyrics, plain: r.plainLyrics } : null;

  const neteaseSearch = async (query, idx = 0) => {
    const r = await getJSON(`https://music.163.com/api/search/get/web?s=${enc(query)}&type=1&limit=6`, {
      headers: { Referer: 'https://music.163.com/' }
    });
    const songs = r?.result?.songs || [];
    const pick = songs[idx] || songs[0];
    if (!pick?.id) return null;
    const ly = await getJSON(`https://music.163.com/api/song/lyric/v1?id=${pick.id}&lv=1&yv=1&tv=-1`, {
      headers: { Referer: 'https://music.163.com/' }
    });
    return ly?.yrc?.lyric ? { yrc: ly.yrc.lyric, synced: ly.lrc?.lyric } : ly?.lrc?.lyric ? { synced: ly.lrc.lyric } : null;
  };

  const qqSearch = async (query) => {
    const r = await getJSON(`https://c.y.qq.com/soso/fcgi-bin/client_search_cp?w=${enc(query)}&p=1&n=5&format=json`, {
      headers: { Referer: 'https://y.qq.com/' }
    });
    const song = r?.data?.song?.list?.[0];
    if (!song?.songmid) return null;
    const ly = await getJSON(`https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid=${enc(song.songmid)}&format=json&nobase64=1`, {
      headers: { Referer: 'https://y.qq.com/' }
    });
    return ly?.lyric ? { synced: decodeHtml(ly.lyric) } : null;
  };

  const kugouSearch = async (query) => {
    const r = await getJSON(`http://mobilecdn.kugou.com/api/v3/search/song?format=json&keyword=${enc(query)}&page=1&pagesize=3`);
    const hash = r?.data?.info?.[0]?.hash;
    if (!hash) return null;
    const c = await getJSON(`http://krcs.kugou.com/search?ver=1&man=yes&client=mobi&keyword=${enc(query)}&duration=${dur * 1000}&hash=${hash}`);
    const cand = c?.candidates?.[0];
    if (!cand?.id) return null;
    const dl = await getJSON(`http://lyrics.kugou.com/download?ver=1&client=pc&id=${cand.id}&accesskey=${cand.accesskey}&fmt=lrc&charset=utf8`);
    if (!dl?.content) return null;
    return { synced: Buffer.from(dl.content, 'base64').toString('utf8') };
  };

  const musixmatchSub = async (titleQ, artistQ) => {
    const tok = await getMxmToken();
    const u = `https://apic-desktop.musixmatch.com/ws/1.1/macro.subtitles.get?format=json&namespace=lyrics_richsynched&subtitle_format=lrc&q_artist=${enc(artistQ)}&q_track=${enc(titleQ)}&usertoken=${enc(tok)}&app_id=web-desktop-app-v1.0`;
    const r = await getJSON(u, { headers: { Cookie: 'x-mxm-token-guid=' } });
    const calls = r?.message?.body?.macro_calls || {};
    const sub = calls['track.subtitles.get']?.message?.body?.subtitle_list?.[0]?.subtitle?.subtitle_body;
    const lyr = calls['track.lyrics.get']?.message?.body?.lyrics?.lyrics_body;
    if (sub) return { synced: sub, plain: lyr };
    if (lyr) return { plain: lyr.replace(/\*{7}[\s\S]*$/, '').trim() };
    return null;
  };

  const megalobizSearch = async (query) => {
    const html = await getText(`https://www.megalobiz.com/search/all?qry=${enc(query)}`);
    const m = html.match(/href="(\/lrc\/maker\/[^"]+)"/);
    if (!m) return null;
    const page = await getText(`https://www.megalobiz.com${m[1]}`);
    const lm = page.match(/<span id="lrc_\d+_lyrics"[^>]*>([\s\S]*?)<\/span>/i);
    return lm ? { synced: decodeHtml(lm[1]) } : null;
  };

  const lyricsifySearch = async (query) => {
    const html = await getText(`https://www.lyricsify.com/search?q=${enc(query)}`);
    const m = html.match(/href="(\/lyrics\/[^"]+)"/);
    if (!m) return null;
    const page = await getText(`https://www.lyricsify.com${m[1]}`);
    const lm = page.match(/<div id="lyrics_\d+_details"[^>]*>([\s\S]*?)<\/div>/i);
    return lm ? { synced: decodeHtml(lm[1]) } : null;
  };

  const rentAnAdviser = async (query) => {
    const html = await getText(`https://www.rentanadviser.com/en/subtitles/subtitles4songs.aspx?q=${enc(query)}`);
    const m = html.match(/href="(getsubtitle\.aspx\?[^"]+)"/i);
    if (!m) return null;
    const page = await getText(`https://www.rentanadviser.com/en/subtitles/${m[1].replace(/&amp;/g, '&')}`);
    const lm = page.match(/<span id="ctl00_ContentPlaceHolder1_lbllyrics"[^>]*>([\s\S]*?)<\/span>/i);
    return lm ? { synced: decodeHtml(lm[1]) } : null;
  };

  const geniusScrape = async (query) => {
    const r = await getJSON(`https://genius.com/api/search/multi?per_page=3&q=${enc(query)}`);
    const hit = (r?.response?.sections || []).flatMap(s => s.hits || []).find(h => h.type === 'song' && h.result?.url);
    if (!hit) return null;
    const html = await getText(hit.result.url);
    const chunks = [...html.matchAll(/<div[^>]*data-lyrics-container="true"[^>]*>([\s\S]*?)<\/div>/gi)].map(m => decodeHtml(m[1]));
    const plain = chunks.join('\n').trim();
    return plain.length > 40 ? { plain } : null;
  };

  const azlyricsScrape = async () => {
    if (!a || !t) return null;
    const url = `https://www.azlyrics.com/lyrics/${slug(a).replace(/^the/, '')}/${slug(t)}.html`;
    const html = await getText(url);
    const m = html.match(/<!-- Usage of azlyrics\.com content[\s\S]*?-->([\s\S]*?)<\/div>/i);
    return m ? { plain: decodeHtml(m[1]).trim() } : null;
  };

  const vagalume = async () => {
    const r = await getJSON(`https://api.vagalume.com.br/search.php?art=${enc(a)}&mus=${enc(t)}`);
    const text = r?.mus?.[0]?.text;
    return text ? { plain: text } : null;
  };

  const chartLyrics = async () => {
    const xml = await getText(`http://api.chartlyrics.com/apiv1.asmx/SearchLyricDirect?artist=${enc(a)}&song=${enc(t)}`);
    const m = xml.match(/<Lyric>([\s\S]*?)<\/Lyric>/i);
    return m && m[1].trim().length > 30 ? { plain: decodeHtml(m[1]).trim() } : null;
  };

  const lyrist = async (titleQ, artistQ) => {
    const r = await getJSON(`https://lyrist.vercel.app/api/${enc(titleQ)}/${enc(artistQ)}`);
    return r?.lyrics ? { plain: r.lyrics } : null;
  };

  const lrclibCached = async (path) => getJSON(`https://lrclib.net/api/${path}`).then(lr);

  const duckDuckGoLyrics = async () => {
    const html = await getText(`https://html.duckduckgo.com/html/?q=${enc(`"${t}" "${a}" lyrics`)}`);
    const links = [...html.matchAll(/uddg=([^&"]+)/g)].map(m => decodeURIComponent(m[1]));
    const target = links.find(u => /genius\.com|azlyrics\.com|musixmatch\.com|lyrics\.com|songlyrics\.com/i.test(u));
    if (!target) return null;
    const page = await getText(target);
    if (/genius\.com/i.test(target)) {
      const chunks = [...page.matchAll(/<div[^>]*data-lyrics-container="true"[^>]*>([\s\S]*?)<\/div>/gi)].map(m => decodeHtml(m[1]));
      if (chunks.length) return { plain: chunks.join('\n').trim() };
    }
    const pm = page.match(/<pre[^>]*id="lyric-body-text"[^>]*>([\s\S]*?)<\/pre>/i) || page.match(/<p[^>]*id="songLyricsDiv"[^>]*>([\s\S]*?)<\/p>/i);
    return pm ? { plain: decodeHtml(pm[1]).trim() } : null;
  };

  const songLyricsScrape = async () => {
    if (!a || !t) return null;
    const html = await getText(`https://www.songlyrics.com/${dashSlug(a)}/${dashSlug(t)}-lyrics/`);
    const m = html.match(/<p[^>]*id="songLyricsDiv"[^>]*>([\s\S]*?)<\/p>/i);
    const txt = m ? decodeHtml(m[1]).trim() : '';
    return txt.length > 60 && !/we do not have the lyrics/i.test(txt) ? { plain: txt } : null;
  };

  const musiXmatchWebSearch = async () => {
    const html = await getText(`https://www.musixmatch.com/lyrics/${dashSlug(a)}/${dashSlug(t)}`);
    const chunks = [...html.matchAll(/<span class="lyrics__content__(?:ok|warning)"[^>]*>([\s\S]*?)<\/span>/gi)].map(m => decodeHtml(m[1]));
    return chunks.length ? { plain: chunks.join('\n').trim() } : null;
  };

  return [
    // Tier 1: Word-timed & precision synced sources (real verified lyrics — no poisoned stubs!)
    ['NetEase YRC', () => neteaseSearch(`${t} ${a}`, 0)],
    ['NetEase Alt', () => neteaseSearch(`${T} ${A}`, 1)],
    ['NetEase Title', () => neteaseSearch(t, 0)],
    ['LRCLIB Exact', () => lrclibCached(`get?track_name=${enc(T)}&artist_name=${enc(A)}&album_name=${enc(AL || '')}&duration=${dur}`)],
    ['LRCLIB Clean', () => lrclibCached(`get?track_name=${enc(t)}&artist_name=${enc(a)}&duration=${dur}`)],
    ['LRCLIB No-Duration', () => lrclibCached(`get?track_name=${enc(t)}&artist_name=${enc(a)}`)],
    ['LRCLIB Search', () => getJSON(`https://lrclib.net/api/search?track_name=${enc(t)}&artist_name=${enc(a)}`).then(arr => pickBestLrcItem(arr, D, a))],
    ['LRCLIB Query', () => getJSON(`https://lrclib.net/api/search?q=${enc(t + ' ' + a)}`).then(arr => pickBestLrcItem(arr, D, a))],
    ['LRCLIB Title', () => getJSON(`https://lrclib.net/api/search?q=${enc(t)}`).then(arr => pickBestLrcItem(arr, D, a))],
    ['LRCLIB Album', () => AL ? getJSON(`https://lrclib.net/api/search?track_name=${enc(t)}&album_name=${enc(AL)}`).then(arr => pickBestLrcItem(arr, D, a)) : null],
    ['QQ Music', () => qqSearch(`${t} ${a}`)],
    ['QQ Title', () => qqSearch(t)],
    ['Kugou LRC', () => kugouSearch(`${t} ${a}`)],
    ['Textyl Synced', () => getJSON(`https://api.textyl.co/api/lyrics?q=${enc(t + ' ' + a)}`).then(r => Array.isArray(r) && r.length ? { synced: r.map(l => `[${Math.floor(l.seconds / 60)}:${(l.seconds % 60).toFixed(2)}]${l.lyrics}`).join('\n') } : null)],
    ['Megalobiz LRC', () => megalobizSearch(`${t} ${a}`)],
    ['Lyricsify LRC', () => lyricsifySearch(`${t} ${a}`)],
    ['RentAnAdviser LRC', () => rentAnAdviser(`${t} ${a}`)],
    // Tier 2: High-coverage plain lyric & web search fallbacks
    ['Genius Web', () => geniusScrape(`${t} ${a}`)],
    ['Genius Raw', () => geniusScrape(`${T} ${A}`)],
    ['Lyrist', () => lyrist(t, a)],
    ['Lyrics.ovh', () => getJSON(`https://api.lyrics.ovh/v1/${enc(a)}/${enc(t)}`).then(r => r?.lyrics ? { plain: r.lyrics } : null)],
    ['Lyrics.ovh Raw', () => getJSON(`https://api.lyrics.ovh/v1/${enc(A)}/${enc(T)}`).then(r => r?.lyrics ? { plain: r.lyrics } : null)],
    ['AZLyrics', () => azlyricsScrape()],
    ['Vagalume', () => vagalume()],
    ['ChartLyrics', () => chartLyrics()],
    ['SongLyrics', () => songLyricsScrape()],
    ['Web Search Fallback', () => duckDuckGoLyrics()],
  ];
}

const cache = new Map();

async function fetchLyrics({ title, artist, album, duration }) {
  let T = (title || '').trim(), A = (artist || '').trim();
  if (!A && /\s+[-–—]\s+/.test(T)) {
    const idx = T.search(/\s+[-–—]\s+/);
    A = T.slice(0, idx).trim();
    T = T.slice(idx).replace(/^\s*[-–—]\s*/, '').trim();
  }
  const key = `${T.toLowerCase()}|${A.toLowerCase()}`;
  if (cache.has(key)) return cache.get(key);

  const sources = buildSources(T, A, album, duration);
  const candidates = [];
  const seen = new Set();

  const pushCand = (source, lines, synced, wordTimed) => {
    if (!lines || lines.length < 3) return;
    const sig = `${wordTimed ? 'W' : synced ? 'S' : 'P'}:${lines.length}:${lines[0].text.slice(0, 18).toLowerCase()}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    candidates.push({ source, lines, synced, wordTimed, score: (wordTimed ? 300 : synced ? 200 : 50) + Math.min(40, lines.length) });
  };

  // Run all 28 sources in parallel with a 5.5s global fast-race cap for snappy UX
  await Promise.race([
    Promise.allSettled(sources.map(([name, fn]) =>
      Promise.resolve().then(fn).then(r => {
        if (!r) return;
        if (r.yrc) { const ls = parseYRC(r.yrc); if (ls.length > 3) pushCand(name, ls, true, true); }
        if (r.synced) { const ls = parseLRC(r.synced); if (ls.length > 3) pushCand(name, ls, true, ls.some(l => l.words)); }
        if (r.plain) { const ls = plainToLines(r.plain, duration); if (ls.length > 3) pushCand(name, ls, false, false); }
      }).catch(() => {})
    )),
    new Promise(resolve => {
      // If we already got a word-synced match after 1.8s, or synced after 3.2s, return early!
      const iv = setInterval(() => {
        if (candidates.some(c => c.wordTimed)) { clearInterval(iv); resolve(); }
      }, 350);
      setTimeout(() => {
        if (candidates.some(c => c.synced)) { clearInterval(iv); resolve(); }
      }, 2800);
      setTimeout(() => { clearInterval(iv); resolve(); }, 5800);
    })
  ]);

  candidates.sort((a, b) => b.score - a.score);
  const result = {
    totalSources: sources.length,
    best: candidates[0] || null,
    alternatives: candidates.slice(0, 6)
  };
  if (result.best) cache.set(key, result);
  return result;
}

module.exports = { fetchLyrics, SOURCE_COUNT: 27 };

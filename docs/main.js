const { app, BrowserWindow, ipcMain, shell, screen, powerSaveBlocker, nativeImage, globalShortcut } = require('electron');
const { execFile, spawn } = require('child_process');
const path = require('path');
const { fetchLyrics, SOURCE_COUNT } = require('./lyrics-engine');

app.setName('Lyrica');
const mac = process.platform === 'darwin';
const ICON = path.join(__dirname, '..', 'build', 'icon.png');
let win = null, overlay = null, awakeId = null;

function create() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 860, minHeight: 560,
    title: 'Lyrica', icon: ICON,
    titleBarStyle: mac ? 'hiddenInset' : 'hidden',
    trafficLightPosition: { x: 20, y: 21 },
    titleBarOverlay: mac ? false : { color: '#00000000', symbolColor: '#ffffff', height: 42 },
    backgroundMaterial: mac ? undefined : 'mica',
    backgroundColor: '#05060b',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'index.html'));
  win.on('closed', () => { overlay?.close(); app.quit(); });
}

app.whenReady().then(() => {
  if (mac && app.dock) {
    try { app.dock.setIcon(nativeImage.createFromPath(ICON)); } catch {}
  }
  create();
  // Emergency / quick hotkey to close desktop overlay from anywhere
  try {
    globalShortcut.register('CommandOrControl+Shift+O', () => {
      if (overlay) { overlay.close(); overlay = null; }
    });
  } catch {}
});
app.on('will-quit', () => { try { globalShortcut.unregisterAll(); } catch {} });
app.on('window-all-closed', () => app.quit());

// ---------- Desktop Click-Through Overlay ----------
ipcMain.handle('overlay', (_, on, displayId) => {
  if (overlay) { overlay.close(); overlay = null; }
  if (!on) return false;
  const d = screen.getAllDisplays().find(x => x.id === displayId) || screen.getPrimaryDisplay();
  const wa = d.workArea || d.bounds;
  overlay = new BrowserWindow({
    x: wa.x, y: wa.y, width: wa.width, height: wa.height,
    transparent: true, frame: false, hasShadow: false, focusable: false, skipTaskbar: true,
    alwaysOnTop: true, resizable: false, movable: false,
    backgroundColor: '#00000000',
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  overlay.setAlwaysOnTop(true, 'floating');
  overlay.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlay.setIgnoreMouseEvents(true, { forward: true });
  overlay.once('ready-to-show', () => overlay?.showInactive());
  overlay.loadFile(path.join(__dirname, 'index.html'), { query: { overlay: '1' } });
  overlay.on('closed', () => { overlay = null; win?.webContents.send('overlayClosed'); });
  return true;
});

// Relay live playback + lyric state from main window to overlay window
ipcMain.on('syncOverlay', (_, payload) => {
  if (overlay && !overlay.isDestroyed()) overlay.webContents.send('overlayState', payload);
});

ipcMain.handle('displays', () => screen.getAllDisplays().map((d, i) => ({
  id: d.id, name: d.label || `Display ${i + 1}`, primary: d.id === screen.getPrimaryDisplay().id,
  size: `${d.bounds.width}×${d.bounds.height}`
})));

ipcMain.handle('keepAwake', (_, on) => {
  if (on && awakeId === null) awakeId = powerSaveBlocker.start('prevent-display-sleep');
  if (!on && awakeId !== null) { powerSaveBlocker.stop(awakeId); awakeId = null; }
});

ipcMain.handle('setFullscreen', (_, on) => {
  if (win && !win.isDestroyed()) win.setFullScreen(!!on);
});

// ---------- Lyrics & Artwork (Main Process, Zero CORS) ----------
ipcMain.handle('fetchLyrics', (_, track) => fetchLyrics(track));
ipcMain.handle('sourceCount', () => SOURCE_COUNT);

function cleanTrackMeta(title, artist) {
  let t = (title || '').trim();
  let a = (artist || '').trim();
  if (!a && /\s+[-–—]\s+/.test(t)) {
    const idx = t.search(/\s+[-–—]\s+/);
    a = t.slice(0, idx).trim();
    t = t.slice(idx).replace(/^\s*[-–—]\s*/, '').trim();
  }
  return { title: t, artist: a };
}

function cleanArtQuery(title, artist) {
  const m = cleanTrackMeta(title, artist);
  const t = m.title
    .replace(/\s*[\(\[][^)\]]*?(official|music video|video|audio|lyric|from |remaster|feat\.?|ft\.?|explicit|hd|4k)[^)\]]*[\)\]]/gi, '')
    .trim();
  return `${t} ${m.artist}`.trim();
}

function getAppleMusicArtwork() {
  if (!mac) return Promise.resolve(null);
  const tmpFile = path.join(app.getPath('temp'), 'lyrica_am_art.bin');
  const script = `
if application "Music" is running then
  tell application "Music"
    if (count of artworks of current track) > 0 then
      set rawBytes to raw data of artwork 1 of current track
      set fRef to open for access POSIX file "${tmpFile}" with write permission
      set eof of fRef to 0
      write rawBytes to fRef
      close access fRef
      return "OK"
    end if
  end tell
end if
return ""`;
  return new Promise(res => {
    execFile('osascript', ['-e', script], { timeout: 3000 }, (err, out) => {
      if (err || !out || !out.includes('OK')) return res(null);
      try {
        const fs = require('fs');
        const buf = fs.readFileSync(tmpFile);
        if (!buf || buf.length < 100) return res(null);
        const isPng = buf[0] === 0x89 && buf[1] === 0x50;
        const mime = isPng ? 'image/png' : 'image/jpeg';
        res(`data:${mime};base64,${buf.toString('base64')}`);
      } catch { res(null); }
    });
  });
}

ipcMain.handle('fetchArt', async (_, { title, artist, url, source }) => {
  try {
    // 1. If Apple Music has no URL, try direct embedded artwork first
    if (!url && source === 'Apple Music') {
      const embedded = await getAppleMusicArtwork();
      if (embedded) return { url: null, dataUrl: embedded };
    }
    // 2. Fall back to Spotify artwork URL or iTunes Search API
    let artUrl = url;
    if (!artUrl && title) {
      const q = cleanArtQuery(title, artist);
      const r = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=3`);
      const j = await r.json();
      artUrl = j.results?.[0]?.artworkUrl100?.replace('100x100', '600x600') || null;
    }
    if (!artUrl) return null;
    const imgRes = await fetch(artUrl);
    if (!imgRes.ok) return { url: artUrl, dataUrl: null };
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const mime = imgRes.headers.get('content-type') || 'image/jpeg';
    return { url: artUrl, dataUrl: `data:${mime};base64,${buf.toString('base64')}` };
  } catch {
    return url ? { url, dataUrl: null } : null;
  }
});

// ---------- Now Playing (macOS Spotify & Apple Music / Windows SMTC) ----------
const MAC_NOW_PLAYING = `
set spOut to ""
set muOut to ""
set spRunning to application "Spotify" is running
set muRunning to application "Music" is running
set permErr to ""
if spRunning then
  try
    tell application "Spotify"
      set pState to (player state as string)
      if pState is "playing" or pState is "paused" then
        set spOut to "spotify|||" & (name of current track) & "|||" & (artist of current track) & "|||" & (album of current track) & "|||" & ((duration of current track) / 1000) & "|||" & player position & "|||" & pState & "|||" & (artwork url of current track)
      end if
    end tell
  on error errMsg number errNum
    if errNum is -1743 then set permErr to "Spotify"
  end try
end if
if muRunning then
  try
    tell application "Music"
      set pState to (player state as string)
      if pState is "playing" or pState is "paused" then
        set muOut to "music|||" & (name of current track) & "|||" & (artist of current track) & "|||" & (album of current track) & "|||" & (duration of current track) & "|||" & player position & "|||" & pState & "|||"
      end if
    end tell
  on error errMsg number errNum
    if errNum is -1743 then set permErr to "Apple Music"
  end try
end if
set chosen to ""
if muOut contains "|||playing|||" then
  set chosen to muOut
else if spOut contains "|||playing|||" then
  set chosen to spOut
else if muOut is not "" then
  set chosen to muOut
else
  set chosen to spOut
end if
return (spRunning as string) & "~~~" & (muRunning as string) & "~~~" & permErr & "~~~" & chosen`;

const WIN_SCRIPT = `
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | ? { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation\`1' })[0]
Function Await($op,$t){ $task=$asTask.MakeGenericMethod($t).Invoke($null,@($op)); $task.Wait(-1)|Out-Null; $task.Result }
[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime] | Out-Null
$m = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
while($true){
 try{
  $s = $m.GetCurrentSession()
  if($s){
   $p = Await ($s.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
   $t = $s.GetTimelineProperties(); $pb = $s.GetPlaybackInfo()
   $pos = $t.Position.TotalSeconds
   if($pb.PlaybackStatus -eq 'Playing'){ $pos += ((Get-Date).ToUniversalTime() - $t.LastUpdatedTime.UtcDateTime).TotalSeconds }
   [Console]::Out.WriteLine(("{0}|||{1}|||{2}|||{3}|||{4}|||{5}|||{6}|||" -f $s.SourceAppUserModelId,$p.Title,$p.Artist,$p.AlbumTitle,$t.EndTime.TotalSeconds,$pos,$pb.PlaybackStatus))
  } else { [Console]::Out.WriteLine("") }
 } catch { [Console]::Out.WriteLine("") }
 [Console]::Out.Flush(); Start-Sleep -Milliseconds 700
}`;

let latest = null;
function parseTrack(raw) {
  if (!raw || !raw.trim()) return null;
  const [src, rawTitle, rawArtist, album, dur, pos, pState, art] = raw.trim().split('|||');
  if (!rawTitle) return null;
  const meta = cleanTrackMeta(rawTitle, rawArtist);
  const n = s => parseFloat(String(s).replace(',', '.')) || 0;
  return {
    source: /spotify/i.test(src) ? 'Spotify' : /music|itunes/i.test(src) ? 'Apple Music' : 'Media',
    title: meta.title, artist: meta.artist, rawTitle, album,
    duration: n(dur), position: n(pos),
    art: art && art.startsWith('http') ? art : null,
    playing: /playing/i.test(pState), t: Date.now()
  };
}

if (process.platform === 'win32') {
  const ps = spawn('powershell', ['-NoProfile', '-Command', WIN_SCRIPT], { windowsHide: true });
  let buf = '';
  ps.stdout.on('data', d => {
    buf += d;
    const ls = buf.split(/\r?\n/);
    buf = ls.pop();
    if (ls.length) {
      const tr = parseTrack(ls.pop());
      latest = {
        track: tr,
        spotifyRunning: tr?.source === 'Spotify',
        musicRunning: tr?.source === 'Apple Music',
        permissionError: ''
      };
    }
  });
  app.on('before-quit', () => ps.kill());
}

let pollBusy = false;
ipcMain.handle('nowPlaying', () => new Promise(res => {
  if (!mac) return res(latest || { track: null, spotifyRunning: false, musicRunning: false, permissionError: '' });
  if (pollBusy) return res(latest);
  pollBusy = true;
  const t0 = Date.now();
  execFile('osascript', ['-e', MAC_NOW_PLAYING], { timeout: 3500 }, (err, out) => {
    pollBusy = false;
    if (err || !out) return res(latest || { track: null, spotifyRunning: false, musicRunning: false, permissionError: '' });
    const [spR, muR, permErr, trackRaw] = out.trim().split('~~~');
    const track = parseTrack(trackRaw);
    if (track && track.playing) track.position += (Date.now() - t0) / 2000;
    latest = {
      track,
      spotifyRunning: spR === 'true',
      musicRunning: muR === 'true',
      permissionError: permErr || ''
    };
    res(latest);
  });
}));

// ---------- Player Controls (Play/Pause, Next, Prev, Seek, Launch) ----------
ipcMain.handle('mediaControl', (_, action, target, value) => new Promise(res => {
  if (mac) {
    const appName = target === 'Apple Music' ? 'Music' : 'Spotify';
    let cmd = '';
    if (action === 'playpause') cmd = `tell application "${appName}" to playpause`;
    else if (action === 'next') cmd = `tell application "${appName}" to next track`;
    else if (action === 'prev') cmd = `tell application "${appName}" to previous track`;
    else if (action === 'seek') cmd = `tell application "${appName}" to set player position to ${Number(value) || 0}`;
    else if (action === 'open') cmd = `tell application "${appName}" to activate`;
    if (!cmd) return res(false);
    execFile('osascript', ['-e', cmd], { timeout: 3000 }, err => res(!err));
  } else if (process.platform === 'win32') {
    if (action === 'open') {
      shell.openExternal(target === 'Apple Music' ? 'music:' : 'spotify:').catch(() => {});
      return res(true);
    }
    const method = action === 'playpause' ? 'TryTogglePlayPauseAsync' : action === 'next' ? 'TrySkipNextAsync' : action === 'prev' ? 'TrySkipPreviousAsync' : null;
    if (!method) return res(false);
    const script = `Add-Type -AssemblyName System.Runtime.WindowsRuntime; $m=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]::RequestAsync().GetAwaiter().GetResult(); $s=$m.GetCurrentSession(); if($s){$s.${method}()|Out-Null}`;
    execFile('powershell', ['-NoProfile', '-Command', script], { windowsHide: true, timeout: 4000 }, err => res(!err));
  } else {
    res(false);
  }
}));

ipcMain.handle('openPermissions', () => {
  shell.openExternal(mac ? 'x-apple.systempreferences:com.apple.preference.security?Privacy_Automation' : 'ms-settings:privacy');
});
ipcMain.handle('platform', () => process.platform);

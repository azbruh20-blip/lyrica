const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('lyrica', {
  nowPlaying: () => ipcRenderer.invoke('nowPlaying'),
  fetchLyrics: track => ipcRenderer.invoke('fetchLyrics', track),
  sourceCount: () => ipcRenderer.invoke('sourceCount'),
  fetchArt: req => ipcRenderer.invoke('fetchArt', req),
  mediaControl: (action, target, value) => ipcRenderer.invoke('mediaControl', action, target, value),
  openPermissions: () => ipcRenderer.invoke('openPermissions'),
  platform: () => ipcRenderer.invoke('platform'),
  overlay: (on, id) => ipcRenderer.invoke('overlay', on, id),
  syncOverlay: payload => ipcRenderer.send('syncOverlay', payload),
  onOverlayState: cb => ipcRenderer.on('overlayState', (_, d) => cb(d)),
  onOverlayClosed: cb => ipcRenderer.on('overlayClosed', cb),
  displays: () => ipcRenderer.invoke('displays'),
  keepAwake: on => ipcRenderer.invoke('keepAwake', on),
  setFullscreen: on => ipcRenderer.invoke('setFullscreen', on)
});

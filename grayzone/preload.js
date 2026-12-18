const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('gzApp', {
  toggleFullscreen: () => ipcRenderer.send('gz:fullscreen'),
  quit: () => ipcRenderer.send('gz:quit'),
});

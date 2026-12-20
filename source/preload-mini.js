const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('mini', {
  onState: (cb) => ipcRenderer.on('mini-state', (_, s) => cb(s)),
  cmd: (c, v) => ipcRenderer.send('mini-cmd', c, v),
  expand: () => ipcRenderer.send('mini-expand'),
  ready: () => ipcRenderer.send('mini-cmd', 'sync'),
});

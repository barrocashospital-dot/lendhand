// Ponte segura: expõe à interface só estas funções, nada de Node.
const { contextBridge, ipcRenderer } = require('electron');
const inv = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);

contextBridge.exposeInMainWorld('api', {
  info: inv('app:info'),
  newCode: inv('settings:newCode'),
  setName: inv('settings:setName'),
  setTheme: inv('settings:setTheme'),
  recents: { list: inv('recents:list'), add: inv('recents:add'), rename: inv('recents:rename'), remove: inv('recents:remove') },
  copy: inv('clipboard:write'),
  hostState: inv('host:state'),
  elevate: inv('host:elevate'),
  setMode: inv('window:mode'),
  attention: inv('window:attention'),
  win: { minimize: inv('window:minimize'), maximize: inv('window:maximize'), close: inv('window:close'), fullscreen: inv('window:fullscreen') },
  openRepo: inv('open:repo'),
  input: (cmd) => ipcRenderer.send('input:exec', cmd),
  onDesktop: (cb) => ipcRenderer.on('host:desktop', (_e, now, prev) => cb(now, prev)),
});

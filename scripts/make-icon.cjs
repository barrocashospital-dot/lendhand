// Gera assets/icon.png (512x512) a partir de um SVG, usando o próprio Electron para desenhar.
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5eead4"/><stop offset="1" stop-color="#818cf8"/></linearGradient></defs>
<rect width="512" height="512" rx="112" fill="#0f121a"/>
<rect x="96" y="120" width="320" height="210" rx="36" fill="none" stroke="url(#g)" stroke-width="30"/>
<path d="M186 404h140M256 330v74" stroke="url(#g)" stroke-width="30" stroke-linecap="round"/>
<path d="M196 226l42 42 82-82" fill="none" stroke="url(#g)" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
  await w.loadURL('data:text/html,' + encodeURIComponent(`<html><body style="margin:0;background:transparent"><div style="width:512px;height:512px">${svg}</div></body></html>`));
  await new Promise((r) => setTimeout(r, 400));
  const img = await w.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  fs.writeFileSync(path.join(__dirname, '..', 'assets', 'icon.png'), img.resize({ width: 512, height: 512 }).toPNG());
  app.quit();
});

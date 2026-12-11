// Gera assets/splash.bmp: tela mostrada pelo .exe portátil enquanto descompacta (alguns segundos).
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');
const W = 480, H = 270;
const logo = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(__dirname, '..', 'assets', 'brand', 'lendhand-fundo-escuro.svg')).toString('base64');
const html = `<html><head><meta charset="utf-8"></head><body style="margin:0;width:${W}px;height:${H}px;background:radial-gradient(circle at 70% 20%,#1a2040,#0a0c11 70%);font-family:'Segoe UI';color:#e8ebf3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;overflow:hidden">
<img src="${logo}" width="280">
<div style="font-size:14px;color:#8b93a7">Abrindo… isso leva alguns segundos</div></body></html>`;
app.whenReady().then(async () => {
  const w = new BrowserWindow({ width: W, height: H, show: false, frame: false, useContentSize: true, webPreferences: { offscreen: true } });
  await w.loadURL('data:text/html,' + encodeURIComponent(html));
  await new Promise((r) => setTimeout(r, 500));
  const img = (await w.webContents.capturePage({ x: 0, y: 0, width: W, height: H })).resize({ width: W, height: H });
  const bgra = img.toBitmap();
  const row = W * 3, pad = (4 - (row % 4)) % 4, size = 54 + (row + pad) * H;
  const b = Buffer.alloc(size);
  b.write('BM'); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10); b.writeUInt32LE(40, 14);
  b.writeInt32LE(W, 18); b.writeInt32LE(H, 22); b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28);
  b.writeUInt32LE((row + pad) * H, 34);
  let o = 54;
  for (let y = H - 1; y >= 0; y--) {
    for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; b[o++] = bgra[i]; b[o++] = bgra[i + 1]; b[o++] = bgra[i + 2]; }
    o += pad;
  }
  fs.writeFileSync(path.join(__dirname, '..', 'assets', 'splash.bmp'), b);
  // prévia em PNG só para conferência (fora do git)
  fs.mkdirSync(path.join(__dirname, '..', 'out'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'out', 'splash-preview.png'), img.toPNG());
  app.quit();
});

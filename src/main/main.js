// Processo principal do Electron: janelas, IPC e acesso ao sistema (entrada, arquivos, elevação).
// A interface (renderer) não tem acesso ao Node; só fala com este processo pela ponte do preload.
import { app, BrowserWindow, ipcMain, desktopCapturer, screen, session, clipboard, shell, nativeTheme } from 'electron';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateCommand } from '../domain/inputCommands.js';
import { normalizeCode } from '../domain/accessCode.js';
import { createJsonRecentStore } from '../infrastructure/jsonRecentStore.js';
import { createSettingsStore } from '../infrastructure/settingsStore.js';
import { isElevated, relaunchElevated } from '../infrastructure/elevation.js';
import { createDesktopWatcher } from '../infrastructure/desktopWatcher.js';
import { migrateLegacyData } from '../infrastructure/legacyData.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');

// ---- argumentos ----
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const hasFlag = (name) => process.argv.includes(`--${name}`);
const profile = arg('profile');
if (profile && /^[\w-]{1,20}$/.test(profile)) {
  app.setPath('userData', path.join(app.getPath('appData'), `lendhand-${profile}`));
}
const fakeInput = process.env.AJR_FAKE_INPUT === '1';

let win = null;
let normalBounds = null;
let hostState = 'idle';
let captureAllowed = false;
let input = null;
let settings, recents;
let selftest = null;
let watcher = null;
const elevated = isElevated();

function getInput() {
  if (fakeInput) return { execute: (c) => console.log('[input]', JSON.stringify(c)), releaseAll() {} };
  if (!input) {
    // import dinâmico: koffi só é carregado quando realmente precisa
    return import('../infrastructure/windowsInput.js').then((m) => (input = m.createWindowsInput()));
  }
  return input;
}

// Cor de fundo antes da página carregar, para não "piscar" no tema errado.
function startDark() {
  const t = settings.get().theme;
  return t === 'dark' || (t === 'system' && nativeTheme.shouldUseDarkColors);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1040, height: 700, minWidth: 860, minHeight: 600,
    frame: false, backgroundColor: startDark() ? '#0a0c11' : '#f3f5f9', show: false,
    title: 'Lendhand',
    icon: path.join(root, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(here, '..', 'preload', 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, // continua transmitindo mesmo minimizado
    },
  });
  win.loadFile(path.join(here, '..', 'renderer', 'index.html'));
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.on('closed', () => { win = null; });
}

const fromMain = (e) => win && e.sender === win.webContents;
const handle = (ch, fn) => ipcMain.handle(ch, (e, ...a) => { if (!fromMain(e)) throw new Error('origem inválida'); return fn(...a); });

function setMode(mode) {
  if (!win) return;
  if (mode === 'banner') {
    if (!normalBounds) normalBounds = win.getBounds();
    const wa = screen.getPrimaryDisplay().workArea;
    const w = 600, h = 64;
    win.setMinimumSize(1, 1);
    win.setResizable(false);
    win.setBounds({ x: Math.round(wa.x + (wa.width - w) / 2), y: wa.y + 8, width: w, height: h });
    win.setAlwaysOnTop(true, 'screen-saver');
    // A faixa fica visível para o amigo, mas não aparece na imagem enviada (não cobre a tela de quem ajuda).
    win.setContentProtection(true);
    win.show();
  } else {
    win.setContentProtection(false);
    win.setAlwaysOnTop(false);
    win.setResizable(true);
    win.setMinimumSize(860, 600);
    if (normalBounds) win.setBounds(normalBounds);
    normalBounds = null;
  }
}

app.whenReady().then(() => {
  const dir = app.getPath('userData');
  if (!profile) {
    // Quem usava o nome antigo (Ajuda Remota) mantém o código e as conexões recentes.
    const appData = app.getPath('appData');
    try { migrateLegacyData(dir, [path.join(appData, 'Ajuda Remota'), path.join(appData, 'ajuda-remota')]); }
    catch (err) { console.error('migração', err); }
  }
  settings = createSettingsStore(dir);
  recents = createJsonRecentStore(dir);

  // Captura só o monitor principal e só depois que o amigo aceitou.
  session.defaultSession.setDisplayMediaRequestHandler(async (_req, cb) => {
    if (!captureAllowed) return cb({});
    const sources = await desktopCapturer.getSources({ types: ['screen'] });
    const primary = screen.getPrimaryDisplay();
    cb({ video: sources.find((s) => s.display_id === String(primary.id)) || sources[0] });
  });
  // Nega tudo, exceto captura de tela durante uma sessão aceita.
  session.defaultSession.setPermissionRequestHandler((_wc, perm, cb) => cb(captureAllowed && ['media', 'display-capture'].includes(perm)));
  session.defaultSession.setPermissionCheckHandler((_wc, perm) => captureAllowed && ['media', 'display-capture'].includes(perm));

  handle('app:info', () => {
    const s = settings.get();
    const forcedCode = arg('code');
    let code = s.code;
    try { if (forcedCode) code = normalizeCode(forcedCode); } catch {}
    return {
      code, myName: arg('name') ?? s.myName, theme: s.theme, elevated, autoHost: hasFlag('host'),
      version: app.getVersion(), profile: profile ?? null, selftest,
    };
  });
  handle('settings:newCode', () => settings.newCode().code);
  handle('settings:setTheme', (t) => { settings.setTheme(String(t)); });
  handle('settings:setName', (n) => { settings.setName(String(n ?? '')); });
  handle('recents:list', () => recents.list());
  handle('recents:add', (e) => recents.add({ code: e?.code }));
  handle('recents:rename', (c, n) => recents.rename(c, String(n ?? '').slice(0, 40)));
  handle('recents:remove', (c) => recents.remove(c));
  handle('clipboard:write', (t) => { clipboard.writeText(String(t).slice(0, 100)); });
  handle('host:state', async (s) => {
    hostState = String(s);
    captureAllowed = hostState === 'asking' || hostState === 'connected';
    if (hostState !== 'connected' && input) input.releaseAll();
    // Durante a sessão, observa a tela protegida do UAC e janelas de administrador em foco.
    if (hostState === 'connected') {
      try {
        watcher ??= createDesktopWatcher({
          selfElevated: elevated,
          onChange: (now, prev) => win?.webContents.send('host:desktop', now, prev),
        });
        watcher.start();
      } catch (err) { console.error('watcher', err); }
    } else watcher?.stop();
  });
  handle('host:elevate', async (code, name) => {
    const args = ['--host', `--code=${normalizeCode(code)}`, `--name=${String(name ?? '').replace(/["\r\n]/g, '').slice(0, 40)}`];
    if (profile) args.push(`--profile=${profile}`);
    const ok = await relaunchElevated(args, { appPath: app.isPackaged ? undefined : root });
    if (ok) setTimeout(() => app.quit(), 300);
    return ok;
  });
  handle('window:mode', (m) => setMode(m));
  handle('window:attention', () => { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); win.flashFrame(true); });
  handle('window:minimize', () => win?.minimize());
  handle('window:maximize', () => { if (!win) return; win.isMaximized() ? win.unmaximize() : win.maximize(); });
  handle('window:fullscreen', () => { if (win) win.setFullScreen(!win.isFullScreen()); });
  handle('window:close', () => win?.close());
  handle('open:repo', () => shell.openExternal('https://github.com/barrocashospital-dot/lendhand'));

  // Comandos do outro PC: só executa quando há sessão aceita, e valida de novo aqui (defesa em profundidade).
  ipcMain.on('input:exec', async (e, raw) => {
    if (!fromMain(e) || hostState !== 'connected') return;
    const cmd = validateCommand(raw);
    if (!cmd) return;
    try { (await getInput()).execute(cmd); } catch (err) { console.error('input', err); }
  });

  if (process.env.AJR_SELFTEST === '1') {
    // Autoteste do pacote: confirma que a ponte com o Windows (koffi) carrega no .exe.
    import('../infrastructure/windowsInput.js')
      .then((m) => { m.createWindowsInput(); selftest = 'input ok'; })
      .catch((e) => { selftest = 'input FALHOU: ' + e.message; });
  }

  createWindow();
});

app.on('window-all-closed', () => { input?.releaseAll(); app.quit(); });

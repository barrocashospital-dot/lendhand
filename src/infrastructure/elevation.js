// Sessão elevada: descobrir se o app já roda como administrador e reabrir como administrador.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export function isElevated() {
  try {
    const koffi = require('koffi');
    const IsUserAnAdmin = koffi.load('shell32.dll').func('int __stdcall IsUserAnAdmin()');
    return IsUserAnAdmin() !== 0;
  } catch { return false; }
}

const psQuote = (s) => `'${String(s).replace(/'/g, "''")}'`;

/**
 * Monta o script que roda JÁ elevado: espera esta cópia do app fechar e só então abre a nova.
 * Motivo: o .exe portátil sempre descompacta na mesma pasta temporária; se a cópia antiga ainda
 * estiver aberta, a nova não consegue sobrescrever os arquivos e trava.
 */
export function buildElevatedScript({ exe, args, waitPids }) {
  const argList = args.map((a) => psQuote(`"${a}"`)).join(',');
  const wait = waitPids.length
    ? `Wait-Process -Id ${waitPids.join(',')} -Timeout 30 -ErrorAction SilentlyContinue; Start-Sleep -Milliseconds 800; `
    : '';
  return `${wait}Start-Process -FilePath ${psQuote(exe)}${argList ? ` -ArgumentList ${argList}` : ''}`;
}

/**
 * Pede ao Windows (UAC) para abrir um PowerShell elevado que reabre o app como administrador.
 * @param {string[]} args argumentos para a nova cópia
 * @param {{appPath?:string}} opts appPath só em desenvolvimento (electron .)
 * @returns {Promise<boolean>} true se o usuário clicou "Sim" no UAC (esta cópia deve fechar em seguida)
 */
export function relaunchElevated(args, { appPath } = {}) {
  const portable = process.env.PORTABLE_EXECUTABLE_FILE;
  const exe = portable || process.execPath;
  const all = appPath ? [appPath, ...args] : args;
  // No .exe portátil, o processo pai é o "lançador" que limpa a pasta temporária: espera por ele também.
  const waitPids = portable ? [process.pid, process.ppid] : [process.pid];
  const inner = buildElevatedScript({ exe, args: all, waitPids });
  const encoded = Buffer.from(inner, 'utf16le').toString('base64');
  const cmd = `Start-Process -FilePath 'powershell.exe' -Verb RunAs -WindowStyle Hidden -ArgumentList '-NoProfile','-WindowStyle','Hidden','-EncodedCommand','${encoded}'`;
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true });
    p.on('exit', (code) => resolve(code === 0));
    p.on('error', () => resolve(false));
  });
}

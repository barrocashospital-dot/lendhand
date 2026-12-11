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
 * Reabre o app como administrador. O Windows mostra o "Sim/Não" do UAC ao usuário.
 * @param {string[]} args argumentos para a nova instância
 * @param {{appPath?:string}} opts appPath só em desenvolvimento (electron .)
 * @returns {Promise<boolean>} true se a nova instância abriu
 */
export function relaunchElevated(args, { appPath } = {}) {
  const exe = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
  const all = appPath ? [appPath, ...args] : args;
  const argList = all.map((a) => psQuote(`"${a}"`)).join(',');
  const cmd = `Start-Process -FilePath ${psQuote(exe)}${argList ? ` -ArgumentList ${argList}` : ''} -Verb RunAs`;
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd], { windowsHide: true });
    p.on('exit', (code) => resolve(code === 0));
    p.on('error', () => resolve(false));
  });
}

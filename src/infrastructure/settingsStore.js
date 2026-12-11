// Configurações locais: o código fixo deste PC (como no AnyDesk) e o nome de quem ajuda.
import path from 'node:path';
import { createJsonFile } from './jsonFile.js';
import { generateCode, normalizeCode } from '../domain/accessCode.js';

function sanitize(raw) {
  let code;
  try { code = normalizeCode(raw?.code); } catch { code = generateCode(); }
  const myName = typeof raw?.myName === 'string' ? raw.myName.slice(0, 40) : '';
  const theme = ['system', 'light', 'dark'].includes(raw?.theme) ? raw.theme : 'system';
  return { code, myName, theme };
}

export function createSettingsStore(dir) {
  const f = createJsonFile(path.join(dir, 'config.json'), sanitize, () => ({}));
  const get = () => { const s = f.read(); f.write(s); return s; }; // grava o código gerado na 1ª vez
  return {
    get,
    newCode() { const s = { ...get(), code: generateCode() }; f.write(s); return s; },
    setTheme(theme) { const s = sanitize({ ...get(), theme }); f.write(s); return s; },
    setName(name) { const s = { ...get(), myName: String(name).slice(0, 40) }; f.write(s); return s; },
  };
}

// Porta RecentStore: sessões recentes num JSON na pasta de dados do app.
import path from 'node:path';
import { createJsonFile } from './jsonFile.js';
import { upsertRecent, renameRecent, removeRecent, sanitizeRecents } from '../domain/recentSessions.js';

export function createJsonRecentStore(dir) {
  const f = createJsonFile(path.join(dir, 'recentes.json'), sanitizeRecents, () => []);
  return {
    list: () => f.read(),
    add(entry) { const l = upsertRecent(f.read(), entry); f.write(l); return l; },
    rename(code, name) { const l = renameRecent(f.read(), code, name); f.write(l); return l; },
    remove(code) { const l = removeRecent(f.read(), code); f.write(l); return l; },
  };
}

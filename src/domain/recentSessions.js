// Lista de sessões recentes: funções puras que devolvem uma lista nova (nada é alterado no lugar).
import { normalizeCode } from './accessCode.js';

export const MAX_RECENTS = 20;

export function upsertRecent(list, { code, name }, now = new Date()) {
  const c = normalizeCode(code);
  const old = list.find((r) => r.code === c);
  const entry = {
    code: c,
    name: (name ?? old?.name ?? '').trim(),
    lastUsed: now.toISOString(),
  };
  return [entry, ...list.filter((r) => r.code !== c)].slice(0, MAX_RECENTS);
}

export function renameRecent(list, code, name) {
  const c = normalizeCode(code);
  return list.map((r) => (r.code === c ? { ...r, name: String(name).trim() } : r));
}

export function removeRecent(list, code) {
  const c = normalizeCode(code);
  return list.filter((r) => r.code !== c);
}

/** Aceita qualquer coisa vinda do disco e devolve só entradas válidas. */
export function sanitizeRecents(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const r of raw) {
    try {
      const code = normalizeCode(r?.code);
      if (out.some((o) => o.code === code)) continue;
      const lastUsed = isNaN(Date.parse(r?.lastUsed)) ? new Date(0).toISOString() : r.lastUsed;
      out.push({ code, name: typeof r?.name === 'string' ? r.name : '', lastUsed });
    } catch { /* entrada inválida: descarta */ }
  }
  return out.slice(0, MAX_RECENTS);
}

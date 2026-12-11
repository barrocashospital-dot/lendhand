// Comandos de mouse/teclado que trafegam entre os PCs.
// Quem recebe ajuda valida TUDO aqui antes de executar: o outro lado nunca é confiável.
import { vkFor } from './keymap.js';

const MAX_WHEEL = 2400;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** @returns {object | null} comando limpo ou null se for inválido */
export function validateCommand(obj) {
  if (!obj || typeof obj !== 'object') return null;
  switch (obj.t) {
    case 'move':
      if (!isNum(obj.x) || !isNum(obj.y)) return null;
      return { t: 'move', x: clamp01(obj.x), y: clamp01(obj.y) };
    case 'down':
    case 'up':
      if (![0, 1, 2].includes(obj.button)) return null;
      return { t: obj.t, button: obj.button };
    case 'wheel':
      if (!isNum(obj.dx) || !isNum(obj.dy)) return null;
      if (Math.abs(obj.dx) > MAX_WHEEL || Math.abs(obj.dy) > MAX_WHEEL) return null;
      return { t: 'wheel', dx: Math.round(obj.dx), dy: Math.round(obj.dy) };
    case 'key':
      if (typeof obj.code !== 'string' || typeof obj.down !== 'boolean') return null;
      if (!vkFor(obj.code)) return null;
      return { t: 'key', code: obj.code, down: obj.down };
    default:
      return null;
  }
}

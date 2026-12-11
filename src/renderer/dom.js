// Utilidades de interface compartilhadas pelas telas.
export const $ = (id) => document.getElementById(id);

const VIEWS = ['home', 'settings', 'host', 'viewer', 'banner'];
const IN_SHELL = ['home', 'settings']; // telas que mostram a barra lateral
export function showView(name) {
  for (const v of VIEWS) $(`view-${v}`).classList.toggle('hidden', v !== name);
  $('shell').classList.toggle('hidden', !IN_SHELL.includes(name));
  document.querySelectorAll('[data-nav]').forEach((b) => b.classList.toggle('active', b.dataset.nav === name));
  document.body.classList.toggle('banner-mode', name === 'banner');
}

let toastTimer;
export function toast(msg, { error = false, ms = 3800 } = {}) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.toggle('err', error);
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}

export const initials = (name) =>
  (String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('') || '?').toUpperCase();

export function timeAgo(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (!isFinite(s)) return '';
  if (s < 60) return 'agora mesmo';
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'ontem' : `há ${d} dias`;
}

/** Formata enquanto digita: 482913507 -> 482 913 507 */
export function maskCode(value) {
  const d = String(value).replace(/\D/g, '').slice(0, 9);
  return d.replace(/(\d{3})(?=\d)/g, '$1 ');
}

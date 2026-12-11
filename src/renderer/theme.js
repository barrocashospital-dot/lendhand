// Tema claro/escuro. "system" segue o Windows e muda junto se o usuário trocar lá.
const media = window.matchMedia('(prefers-color-scheme: dark)');
let pref = 'system';

const effective = () => (pref === 'system' ? (media.matches ? 'dark' : 'light') : pref);

function apply() {
  document.documentElement.dataset.theme = effective();
  document.querySelectorAll('[data-theme-opt]').forEach((b) => {
    const on = b.dataset.themeOpt === pref;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', String(on));
  });
}
media.addEventListener('change', () => { if (pref === 'system') apply(); });

export function initTheme(initial, save) {
  pref = ['system', 'light', 'dark'].includes(initial) ? initial : 'system';
  apply();
  const set = (p) => { pref = p; apply(); save(p); };
  document.querySelectorAll('[data-theme-opt]').forEach((b) => { b.onclick = () => set(b.dataset.themeOpt); });
  return { toggle: () => set(effective() === 'dark' ? 'light' : 'dark') };
}

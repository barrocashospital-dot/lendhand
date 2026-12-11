// Tela inicial: código deste PC, formulário de conexão e sessões recentes.
import { $, initials, timeAgo, maskCode, toast } from './dom.js';
import { formatCode, normalizeCode } from '../domain/accessCode.js';

const ICON_GO = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';
const ICON_EDIT = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/></svg>';
const ICON_DEL = '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

export function createHomeView({ api, onConnect, onHost }) {
  const inCode = $('inCode');
  const inName = $('inName');

  inCode.addEventListener('input', () => { inCode.value = maskCode(inCode.value); inCode.classList.remove('invalid'); });
  inName.addEventListener('change', () => api.setName(inName.value.trim()));

  $('formConnect').addEventListener('submit', (e) => {
    e.preventDefault();
    try {
      const code = normalizeCode(inCode.value);
      onConnect(code, inName.value.trim());
    } catch (err) {
      inCode.classList.remove('invalid'); void inCode.offsetWidth; inCode.classList.add('invalid');
      toast(err.message, { error: true });
    }
  });
  $('btnHomeCopy').addEventListener('click', async () => {
    const btn = $('btnHomeCopy');
    await api.copy($('homeCode').textContent);
    btn.classList.add('done');
    setTimeout(() => btn.classList.remove('done'), 1500);
    toast('Código copiado! Cole no WhatsApp do seu amigo.');
  });
  $('btnHost').addEventListener('click', () => onHost(false));
  $('btnHostAdmin').addEventListener('click', () => onHost(true));

  async function renderRecents() {
    const list = await api.recents.list();
    const ul = $('recentList');
    ul.replaceChildren();
    $('recentEmpty').classList.toggle('hidden', list.length > 0);
    list.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = 'recent';
      li.style.animationDelay = `${i * 40}ms`;
      const display = r.name || `PC ${formatCode(r.code)}`;
      li.innerHTML = `
        <div class="avatar"></div>
        <div class="info"><span class="name" spellcheck="false"></span><span class="meta mono"></span></div>
        <button class="icon-btn go" title="Conectar">${ICON_GO}</button>
        <button class="icon-btn edit" title="Dar um apelido">${ICON_EDIT}</button>
        <button class="icon-btn del" title="Apagar da lista">${ICON_DEL}</button>`;
      const av = li.querySelector('.avatar');
      if (r.name) av.textContent = initials(r.name);
      else av.innerHTML = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';
      const nameEl = li.querySelector('.name');
      nameEl.textContent = display;
      li.querySelector('.meta').textContent = `${formatCode(r.code)} · ${timeAgo(r.lastUsed)}`;

      li.querySelector('.go').onclick = () => onConnect(r.code, inName.value.trim());
      li.querySelector('.del').onclick = async () => { await api.recents.remove(r.code); renderRecents(); };
      li.querySelector('.edit').onclick = () => {
        nameEl.contentEditable = 'true';
        nameEl.textContent = r.name;
        nameEl.focus();
        const save = async () => {
          nameEl.contentEditable = 'false';
          await api.recents.rename(r.code, nameEl.textContent.trim());
          renderRecents();
        };
        nameEl.onblur = save;
        nameEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); nameEl.blur(); } if (e.key === 'Escape') { nameEl.textContent = r.name; nameEl.blur(); } };
      };
      ul.append(li);
    });
  }

  return {
    render({ code, myName }) {
      $('homeCode').textContent = formatCode(code);
      if (myName && !inName.value) inName.value = myName;
      renderRecents();
    },
    prefill(code) { inCode.value = maskCode(code); },
  };
}

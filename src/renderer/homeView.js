// Tela inicial: cartões (este computador + recentes) e painel de ações à direita.
import { $, initials, timeAgo, maskCode, toast } from './dom.js';
import { formatCode, normalizeCode } from '../domain/accessCode.js';

const ICON_MONITOR = '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>';
const ICON_GO = '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

export function createHomeView({ api, onConnect, onHost, onNewCode }) {
  const inCode = $('inCode');
  const inName = $('inName');
  let recents = [];
  let selected = null; // null = este computador; senão, código do recente

  const myName = () => inName.value.trim();

  inCode.addEventListener('input', () => { inCode.value = maskCode(inCode.value); inCode.parentElement.classList.remove('invalid'); });
  inName.addEventListener('change', () => api.setName(myName()));

  $('formConnect').addEventListener('submit', (e) => {
    e.preventDefault();
    try { onConnect(normalizeCode(inCode.value), myName()); }
    catch (err) {
      const box = inCode.parentElement;
      box.classList.remove('invalid'); void box.offsetWidth; box.classList.add('invalid');
      toast(err.message, { error: true });
    }
  });

  async function copy(text, btn) {
    await api.copy(text);
    if (btn) { btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1500); }
    toast('Código copiado! Cole no WhatsApp do seu amigo.');
  }

  // ---- painel: este computador ----
  $('btnHomeCopy').onclick = () => copy($('homeCode').textContent, $('btnHomeCopy'));
  $('btnHost').onclick = () => onHost(false);
  $('btnHostAdmin').onclick = () => onHost(true);
  $('btnHomeNewCode').onclick = () => onNewCode();
  $('cardSelf').onclick = () => select(null);
  $('cardSelf').onkeydown = (e) => { if (e.key === 'Enter') select(null); };

  // ---- painel: recente escolhido ----
  const current = () => recents.find((r) => r.code === selected);
  $('prClose').onclick = () => select(null);
  $('prConnect').onclick = () => current() && onConnect(current().code, myName());
  $('prCopy').onclick = () => current() && copy(formatCode(current().code));
  $('prDelete').onclick = async () => {
    const r = current(); if (!r) return;
    await api.recents.remove(r.code);
    toast(`${r.name || 'Computador'} apagado da lista.`);
    selected = null;
    refresh();
  };
  $('prRename').onclick = () => {
    const r = current(); if (!r) return;
    $('prRenameForm').classList.toggle('hidden');
    $('prRenameInput').value = r.name;
    $('prRenameInput').focus();
  };
  $('prRenameForm').onsubmit = async (e) => {
    e.preventDefault();
    await api.recents.rename(selected, $('prRenameInput').value.trim());
    $('prRenameForm').classList.add('hidden');
    refresh();
  };

  function select(code) {
    selected = code;
    $('cardSelf').classList.toggle('selected', code === null);
    document.querySelectorAll('#recentList .device').forEach((li) => li.classList.toggle('selected', li.dataset.code === code));
    $('panelSelf').classList.toggle('hidden', code !== null);
    $('panelRecent').classList.toggle('hidden', code === null);
    $('prRenameForm').classList.add('hidden');
    const r = current();
    if (r) {
      $('prName').textContent = r.name || 'Computador sem apelido';
      $('prCode').textContent = formatCode(r.code);
      $('prWhen').textContent = `Último acesso ${timeAgo(r.lastUsed)}`;
    }
  }

  function renderRecents() {
    const ul = $('recentList');
    ul.replaceChildren();
    $('recentEmpty').classList.toggle('hidden', recents.length > 0);
    $('recentCount').textContent = recents.length || '';
    recents.forEach((r, i) => {
      const li = document.createElement('li');
      li.className = 'device recent';
      li.tabIndex = 0;
      li.dataset.code = r.code;
      li.style.animationDelay = `${i * 35}ms`;
      li.innerHTML = `
        <div class="device-top">
          <span class="device-icon other"></span>
          <button class="quick go" title="Conectar agora">Conectar ${ICON_GO}</button>
        </div>
        <strong class="device-name"></strong>
        <span class="device-meta mono"></span>`;
      const icon = li.querySelector('.device-icon');
      if (r.name) icon.textContent = initials(r.name); else icon.innerHTML = ICON_MONITOR;
      li.querySelector('.device-name').textContent = r.name || 'Computador sem apelido';
      li.querySelector('.device-meta').textContent = `${formatCode(r.code)} · ${timeAgo(r.lastUsed)}`;
      li.querySelector('.go').onclick = (e) => { e.stopPropagation(); onConnect(r.code, myName()); };
      li.onclick = () => select(r.code);
      li.onkeydown = (e) => { if (e.key === 'Enter') select(r.code); };
      ul.append(li);
    });
  }

  async function refresh() {
    recents = await api.recents.list();
    if (selected && !current()) selected = null;
    renderRecents();
    select(selected);
  }

  return {
    render({ code, myName: name }) {
      $('homeCode').textContent = formatCode(code);
      $('cardSelfCode').textContent = formatCode(code);
      if (name && !inName.value) inName.value = name;
      refresh();
    },
    setName(name) { inName.value = name; },
  };
}

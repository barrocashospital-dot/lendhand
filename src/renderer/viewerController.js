// Tela "Ajudar alguém": mostra a tela remota e transforma mouse/teclado em comandos.
import { $, showView, toast } from './dom.js';
import { formatCode } from '../domain/accessCode.js';
import { createViewerSession } from '../application/viewerSession.js';
import { createPeerSignaling } from '../infrastructure/peerSignaling.js';

const MESSAGES = {
  connecting: 'Procurando o computador do seu amigo…',
  'waiting-accept': 'Achamos! Aguardando seu amigo clicar em "Aceitar"…',
  denied: 'Seu amigo recusou o pedido (ou não respondeu a tempo).',
  busy: 'Este computador já está numa sessão com outra pessoa.',
  ended: 'A sessão foi encerrada.',
};

export function createViewerController({ api, onExit }) {
  const video = $('remote');
  const overlay = $('viewerOverlay');
  let session = null;
  let pressed = new Set();
  let pendingMove = null;

  const showOverlay = (text, { error = false, cancelLabel = 'Cancelar' } = {}) => {
    overlay.classList.remove('hidden');
    overlay.classList.toggle('err', error);
    $('viewerStatus').textContent = text;
    $('btnViewerCancel').textContent = cancelLabel;
  };

  // Avisos sobre a tela do amigo (UAC ou janela de administrador).
  function onNotice(n) {
    const el = $('viewerNotice');
    if (n.secure) {
      el.innerHTML = '<strong>Seu amigo está numa janela de permissão do Windows (UAC).</strong> Ela aparece só para ele, por segurança. Peça para ele clicar em <em>Sim</em> ou <em>Não</em> — a imagem volta sozinha.';
    } else if (n.adminWindow) {
      el.innerHTML = '<strong>A janela em foco é de administrador.</strong> No modo normal o Windows bloqueia seu mouse e teclado nela. Peça para seu amigo clicar fora dela, ou reconectar usando <em>Receber ajuda como administrador</em>.';
    }
    el.classList.toggle('hidden', !n.secure && !n.adminWindow);
  }

  function onState(state, data) {
    if (state !== 'connected') $('viewerNotice').classList.add('hidden');
    if (state === 'connected') {
      if (data.stream && video.srcObject !== data.stream) video.srcObject = data.stream;
      if (!data.stream) return showOverlay('Conectado! Recebendo a imagem…');
      overlay.classList.add('hidden');
      if (data.verification) {
        $('viewerVerify').textContent = data.verification;
        $('viewerVerify').classList.remove('hidden');
      }
      $('viewerName').textContent = 'Conectado';
      video.focus();
    } else if (state === 'connecting' || state === 'waiting-accept') {
      showOverlay(MESSAGES[state]);
    } else if (state === 'failed') {
      showOverlay(data.error, { error: true, cancelLabel: 'Voltar' });
    } else if (MESSAGES[state]) {
      releaseKeys();
      video.srcObject = null;
      showOverlay(MESSAGES[state], { error: true, cancelLabel: 'Voltar' });
    }
  }

  // ---- mouse: coordenadas normalizadas (0..1) sobre a imagem visível ----
  function toNormalized(e) {
    const r = video.getBoundingClientRect();
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return null;
    const scale = Math.min(r.width / vw, r.height / vh);
    const w = vw * scale, h = vh * scale;
    const x = (e.clientX - r.left - (r.width - w) / 2) / w;
    const y = (e.clientY - r.top - (r.height - h) / 2) / h;
    if (x < 0 || x > 1 || y < 0 || y > 1) return null;
    return { x, y };
  }
  const send = (cmd) => session?.send(cmd);
  video.addEventListener('mousemove', (e) => {
    const p = toNormalized(e);
    if (!p) return;
    if (!pendingMove) requestAnimationFrame(() => { send({ t: 'move', ...pendingMove }); pendingMove = null; });
    pendingMove = p;
  });
  video.addEventListener('mousedown', (e) => {
    const p = toNormalized(e);
    if (!p) return;
    video.focus();
    send({ t: 'move', ...p });
    send({ t: 'down', button: e.button });
    e.preventDefault();
  });
  window.addEventListener('mouseup', (e) => { if (session?.state === 'connected') send({ t: 'up', button: e.button }); });
  video.addEventListener('contextmenu', (e) => e.preventDefault());
  video.addEventListener('wheel', (e) => {
    e.preventDefault();
    const k = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? 800 : 1;
    const clamp = (v) => Math.max(-2400, Math.min(2400, Math.round(v)));
    send({ t: 'wheel', dx: clamp(e.deltaX * k * 1.2), dy: clamp(-e.deltaY * k * 1.2) });
  }, { passive: false });

  // ---- teclado ----
  const onKey = (down) => (e) => {
    if (session?.state !== 'connected' || document.activeElement !== video) return;
    e.preventDefault();
    if (down) pressed.add(e.code); else pressed.delete(e.code);
    send({ t: 'key', code: e.code, down });
  };
  window.addEventListener('keydown', onKey(true));
  window.addEventListener('keyup', onKey(false));
  function releaseKeys() { for (const c of pressed) send({ t: 'key', code: c, down: false }); pressed = new Set(); }
  window.addEventListener('blur', releaseKeys);
  video.addEventListener('blur', releaseKeys);

  function end() {
    releaseKeys();
    session?.stop(); session = null;
    video.srcObject = null;
    onExit();
  }

  $('btnViewerEnd').onclick = end;
  $('btnViewerBack').onclick = end;
  $('btnViewerCancel').onclick = end;
  $('btnFull').onclick = () => api.win.fullscreen();

  return {
    async connect(code, myName) {
      $('viewerName').textContent = 'Conectando';
      $('viewerCode').textContent = formatCode(code);
      $('viewerVerify').classList.add('hidden');
      showView('viewer');
      session = createViewerSession({ signaling: createPeerSignaling(), recents: api.recents, onState, onNotice });
      try { await session.connect(code, myName); }
      catch (e) { showOverlay(e.message, { error: true, cancelLabel: 'Voltar' }); }
    },
    get active() { return !!session; },
  };
}

// Tela "Receber ajuda": liga o caso de uso hostSession à interface (código, pedido de aceite, faixa).
import { $, showView, toast, initials } from './dom.js';
import { formatCode } from '../domain/accessCode.js';
import { createHostSession } from '../application/hostSession.js';
import { createPeerSignaling } from '../infrastructure/peerSignaling.js';
import { createScreenCapture } from '../infrastructure/screenCapture.js';

const CONSENT_MS = 60_000;

export function createHostController({ api, onExit }) {
  let session = null;
  let code = null;
  let elevated = false;
  let wasConnected = false;

  function askConsent({ name, signal }) {
    api.attention();
    $('consentName').textContent = name;
    $('consentAvatar').textContent = initials(name);
    $('consentMode').textContent = elevated
      ? 'Modo administrador: a pessoa também poderá usar janelas de administrador.'
      : '';
    $('consentMode').className = elevated ? 'note admin' : 'note';
    const bar = $('consentBar');
    bar.style.transition = 'none'; bar.style.transform = 'scaleX(1)';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      bar.style.transition = `transform ${CONSENT_MS}ms linear`; bar.style.transform = 'scaleX(0)';
    }));
    $('consent').classList.remove('hidden');
    $('btnAccept').focus();
    return new Promise((resolve) => {
      const done = (v) => {
        $('consent').classList.add('hidden');
        $('btnAccept').onclick = $('btnDeny').onclick = null;
        resolve(v);
      };
      $('btnAccept').onclick = () => done(true);
      $('btnDeny').onclick = () => done(false);
      signal.addEventListener('abort', () => { done(false); toast('Pedido recusado automaticamente (sem resposta).'); });
    });
  }

  function onState(state, data) {
    api.hostState(state);
    const status = $('hostStatus');
    if (state === 'waiting') {
      if (wasConnected) {
        wasConnected = false;
        api.setMode('normal');
        showView('host');
        toast('Sessão encerrada.');
      }
      status.className = 'status ok';
      status.textContent = data?.error || 'Pronto. Aguardando seu amigo digitar o código…';
      if (data?.error) status.className = 'status err';
    } else if (state === 'connected') {
      wasConnected = true;
      $('bannerName').textContent = data.name;
      $('bannerVerify').textContent = data.verification || '····';
      $('bannerVerify').title = 'Código de verificação: deve ser igual ao que aparece para quem está ajudando';
      showView('banner');
      api.setMode('banner');
    }
  }

  async function start(info) {
    code = info.code; elevated = info.elevated;
    $('hostCode').textContent = formatCode(code);
    $('hostStatus').className = 'status';
    $('hostStatus').textContent = 'Conectando ao serviço de códigos…';
    $('hostModeNote').className = elevated ? 'note admin' : 'note';
    $('hostModeNote').textContent = elevated
      ? 'Modo administrador ativo: a pessoa vai conseguir usar PowerShell de administrador, instaladores e o Gerenciador de Tarefas. A janela "Deseja permitir…?" do Windows só aparece para você — clique nela quando pedirem.'
      : 'Modo normal: a pessoa não conseguirá clicar em janelas de administrador. Se precisar, pare e use "Receber ajuda como administrador".';
    showView('host');

    session = createHostSession({
      signaling: createPeerSignaling(), screen: createScreenCapture(),
      input: { execute: (c) => api.input(c) }, askConsent, onState,
      consentTimeoutMs: CONSENT_MS,
    });
    // O código pode ficar preso por alguns segundos no serviço (ex.: logo após reabrir como administrador).
    for (let attempt = 1; ; attempt++) {
      try { await session.start(code); return; }
      catch (e) {
        if (attempt >= 4 || !/já está aberto/.test(e.message)) {
          $('hostStatus').className = 'status err';
          $('hostStatus').textContent = e.message;
          return;
        }
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }

  function stop() {
    session?.stop(); session = null;
    if (wasConnected) { wasConnected = false; api.setMode('normal'); }
    api.hostState('idle');
  }

  api.onDesktop((now, prev) => session?.reportDesktop(now, prev));

  $('btnBannerEnd').onclick = () => session?.endSession();
  $('btnStopHost').onclick = () => { stop(); onExit(); };
  $('btnCopy').onclick = async () => { await api.copy(formatCode(code)); toast('Código copiado. Cole no WhatsApp do seu amigo.'); };
  $('btnNewCode').onclick = async () => {
    stop();
    const newCode = await api.newCode();
    await start({ code: newCode, elevated });
    toast('Código novo gerado. O antigo não funciona mais.');
  };

  return { start, stop, get active() { return !!session; } };
}

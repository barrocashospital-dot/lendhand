// Caso de uso: "Receber ajuda". Espera um pedido, pede autorização e, se aceito,
// transmite a tela e executa só comandos válidos.
import { peerIdFor } from '../domain/accessCode.js';
import { validateCommand } from '../domain/inputCommands.js';
import { verificationCode } from '../domain/verification.js';
import { CONTROL } from './ports.js';

export function createHostSession({
  signaling, screen, input, askConsent, onState = () => {},
  consentTimeoutMs = 60_000, helloTimeoutMs = 15_000,
}) {
  let state = 'idle';
  let current = null; // { ch, stream }

  const set = (s, data = {}) => { state = s; onState(s, data); };

  function endCurrent(notify) {
    if (!current) return;
    const { ch, stream } = current;
    current = null;
    if (notify) { try { ch.send({ t: CONTROL.BYE }); } catch {} }
    if (stream) screen.release(stream);
    try { ch.close(); } catch {}
    if (state !== 'idle') set('waiting');
  }

  function waitHello(ch) {
    return new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), helloTimeoutMs);
      ch.onMessage((m) => {
        if (m?.t === CONTROL.HELLO) { clearTimeout(timer); resolve(m); }
      });
      ch.onClose(() => { clearTimeout(timer); resolve(null); });
    });
  }

  async function ask(name) {
    const ctrl = new AbortController();
    let timer;
    const timeout = new Promise((r) => { timer = setTimeout(() => { ctrl.abort(); r(false); }, consentTimeoutMs); });
    try {
      return Boolean(await Promise.race([askConsent({ name, signal: ctrl.signal }), timeout]));
    } finally { clearTimeout(timer); }
  }

  async function handleIncoming(ch) {
    if (state !== 'waiting' || current) {
      try { ch.send({ t: CONTROL.BUSY }); } catch {}
      ch.close();
      return;
    }
    current = { ch, stream: null };
    let closed = false;
    ch.onClose(() => { closed = true; endCurrent(false); });

    const hello = await waitHello(ch);
    if (!hello || closed) { endCurrent(false); return; }
    const name = String(hello.name ?? '').slice(0, 40) || 'Alguém';

    set('asking', { name });
    const ok = await ask(name);
    if (closed) return;
    if (!ok) {
      try { ch.send({ t: CONTROL.DENIED }); } catch {}
      endCurrent(false);
      return;
    }

    try {
      current.stream = await screen.capture();
    } catch (e) {
      endCurrent(true);
      set('waiting', { error: 'Não foi possível capturar a tela.' });
      return;
    }
    ch.sendStream(current.stream);
    ch.send({ t: CONTROL.ACCEPTED });

    ch.onMessage((m) => {
      if (m?.t === CONTROL.BYE) return endCurrent(false);
      const cmd = validateCommand(m);
      if (cmd) input.execute(cmd);
    });

    let verification = null;
    try {
      const fp = await ch.fingerprints();
      verification = await verificationCode(fp.local, fp.remote);
    } catch {}
    if (current?.ch === ch) set('connected', { name, verification });
  }

  return {
    get state() { return state; },
    async start(code) {
      signaling.onIncoming((ch) => { handleIncoming(ch).catch(() => endCurrent(false)); });
      await signaling.listen(peerIdFor(code));
      set('waiting');
    },
    /**
     * Estado da tela do Windows mudou (ver desktopWatcher). Avisa quem ajuda e, quando a tela
     * protegida do UAC fecha, recaptura a tela: a captura antiga pode ficar congelada.
     */
    async reportDesktop(now, prev = {}) {
      if (state !== 'connected' || !current) return;
      const { ch } = current;
      try { ch.send({ t: 'notice', secure: !!now.secure, adminWindow: !!now.adminWindow }); } catch {}
      if (prev.secure && !now.secure) {
        try {
          const fresh = await screen.capture();
          if (current?.ch !== ch) { screen.release(fresh); return; }
          const old = current.stream;
          ch.replaceStream(fresh);
          current.stream = fresh;
          if (old) screen.release(old);
        } catch { /* mantém a captura antiga */ }
      }
    },
    /** Encerra a sessão atual, mas continua esperando novos pedidos. */
    endSession() { endCurrent(true); },
    stop() {
      endCurrent(true);
      signaling.destroy();
      set('idle');
    },
  };
}

// Caso de uso: "Ajudar alguém". Conecta pelo código, espera o aceite e envia comandos.
import { normalizeCode, peerIdFor } from '../domain/accessCode.js';
import { validateCommand } from '../domain/inputCommands.js';
import { verificationCode } from '../domain/verification.js';
import { validateNotice } from '../domain/sessionNotice.js';
import { CONTROL } from './ports.js';

export function createViewerSession({ signaling, recents, onState = () => {}, onNotice = () => {}, acceptTimeoutMs = 75_000 }) {
  let state = 'idle';
  let ch = null;
  let stream = null;
  let timer = null;
  let verification = null;

  const set = (s, data = {}) => { state = s; onState(s, data); };
  const finish = (s, data) => {
    clearTimeout(timer);
    if (ch) { const c = ch; ch = null; try { c.close(); } catch {} }
    stream = null;
    verification = null;
    set(s, data);
  };

  return {
    get state() { return state; },
    async connect(rawCode, myName) {
      const code = normalizeCode(rawCode);
      set('connecting', { code });
      try {
        ch = await signaling.connect(peerIdFor(code));
      } catch (e) {
        return finish('failed', { code, error: e?.message || 'Não foi possível conectar.' });
      }
      const myCh = ch;
      ch.onStream((s) => { stream = s; if (state === 'connected') set('connected', { code, stream, verification }); });
      ch.onClose(() => { if (ch === myCh && state !== 'idle') finish('ended', { code }); });
      ch.onMessage(async (m) => {
        if (ch !== myCh) return;
        if (m?.t === CONTROL.ACCEPTED) {
          clearTimeout(timer);
          await recents.add({ code }).catch(() => {});
          try {
            const fp = await myCh.fingerprints();
            verification = await verificationCode(fp.local, fp.remote);
          } catch {}
          set('connected', { code, stream, verification });
        } else if (m?.t === CONTROL.DENIED) finish('denied', { code });
        else if (m?.t === CONTROL.BUSY) finish('busy', { code });
        else if (m?.t === CONTROL.BYE) finish('ended', { code });
        else if (state === 'connected') { const n = validateNotice(m); if (n) onNotice(n); }
      });
      ch.send({ t: CONTROL.HELLO, name: String(myName ?? '').slice(0, 40) });
      set('waiting-accept', { code });
      timer = setTimeout(() => { if (state === 'waiting-accept') finish('denied', { code, timeout: true }); }, acceptTimeoutMs);
    },
    send(cmd) {
      if (state !== 'connected' || !ch) return;
      const clean = validateCommand(cmd);
      if (clean) ch.send(clean);
    },
    stop() {
      if (ch) { try { ch.send({ t: CONTROL.BYE }); } catch {} }
      finish('idle');
    },
  };
}

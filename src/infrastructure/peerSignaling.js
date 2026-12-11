// Implementação da porta Signaling usando PeerJS (roda no renderer).
// O broker público do PeerJS só troca o "endereço" inicial. Imagem e comandos vão direto,
// criptografados pelo WebRTC (DTLS/SRTP).
import { Peer } from 'peerjs';
import { fingerprintFromSdp } from '../domain/verification.js';

const ICE = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ],
};
const CONNECT_TIMEOUT_MS = 20_000;

const friendly = (err) => {
  switch (err?.type) {
    case 'peer-unavailable': return 'Código não encontrado. Confira o número e se o app do seu amigo está em "Receber ajuda".';
    case 'unavailable-id': return 'Este código já está aberto em outro lugar. Feche o outro app ou gere um código novo.';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
      return 'Sem conexão com o serviço de códigos. Verifique sua internet.';
    case 'browser-incompatible': return 'Este computador não suporta conexão direta.';
    default: return err?.message || 'Não foi possível conectar.';
  }
};

function openPeer(id) {
  return new Promise((resolve, reject) => {
    const peer = id ? new Peer(id, { config: ICE, debug: 1 }) : new Peer({ config: ICE, debug: 1 });
    const fail = (e) => { peer.destroy(); reject(new Error(friendly(e))); };
    peer.once('open', () => { peer.off('error', fail); resolve(peer); });
    peer.once('error', fail);
  });
}

/** Embrulha DataConnection (+ chamada de mídia) num Channel com vários ouvintes. */
function wrap(peer, conn, { ownsPeer }) {
  const L = { msg: [], close: [], stream: [] };
  let call = null;
  let closed = false;
  let pendingStream = null;

  const emitClose = () => {
    if (closed) return;
    closed = true;
    try { call?.close(); } catch {}
    try { conn.close(); } catch {}
    if (ownsPeer) peer.destroy();
    L.close.forEach((f) => f());
  };

  conn.on('data', (d) => L.msg.forEach((f) => f(d)));
  conn.on('close', emitClose);
  conn.on('error', emitClose);
  const pc = conn.peerConnection;
  pc?.addEventListener('connectionstatechange', () => {
    if (['failed', 'closed'].includes(pc.connectionState)) emitClose();
  });

  // Só aceita vídeo vindo do mesmo PC que abriu o canal.
  const onCall = (c) => {
    if (c.peer !== conn.peer) { c.close(); return; }
    call = c;
    c.answer();
    c.on('stream', (s) => { pendingStream = s; L.stream.forEach((f) => f(s)); });
  };
  peer.on('call', onCall);

  return {
    remoteId: conn.peer,
    send(m) { if (!closed && conn.open) conn.send(m); },
    onMessage(f) { L.msg.push(f); },
    onClose(f) { L.close.push(f); },
    onStream(f) { L.stream.push(f); if (pendingStream) f(pendingStream); },
    sendStream(stream) {
      call = peer.call(conn.peer, stream);
      // Prioriza nitidez de texto em vez de fluidez, como em acesso remoto.
      stream.getVideoTracks().forEach((t) => { t.contentHint = 'detail'; });
    },
    replaceStream(stream) {
      const track = stream.getVideoTracks()[0];
      track.contentHint = 'detail';
      const sender = call?.peerConnection?.getSenders().find((x) => x.track?.kind === 'video' || x.track === null);
      sender?.replaceTrack(track);
    },
    async fingerprints() {
      const local = fingerprintFromSdp(pc?.localDescription?.sdp);
      const remote = fingerprintFromSdp(pc?.remoteDescription?.sdp);
      if (!local || !remote) throw new Error('sem fingerprint');
      return { local, remote };
    },
    close() { emitClose(); },
  };
}

export function createPeerSignaling() {
  let hostPeer = null;
  let incoming = () => {};

  return {
    async listen(peerId) {
      hostPeer = await openPeer(peerId);
      hostPeer.on('connection', (conn) => {
        conn.once('open', () => incoming(wrap(hostPeer, conn, { ownsPeer: false })));
      });
      // Se o broker cair, tenta reconectar sem perder o código.
      hostPeer.on('disconnected', () => { setTimeout(() => hostPeer && !hostPeer.destroyed && hostPeer.reconnect(), 2000); });
    },
    onIncoming(cb) { incoming = cb; },
    async connect(peerId) {
      const peer = await openPeer(null);
      return new Promise((resolve, reject) => {
        const conn = peer.connect(peerId, { reliable: true, serialization: 'json' });
        const timer = setTimeout(() => fail({ message: 'Tempo esgotado. O PC do seu amigo pode estar numa rede que bloqueia conexão direta.' }), CONNECT_TIMEOUT_MS);
        function fail(e) { clearTimeout(timer); peer.destroy(); reject(new Error(friendly(e))); }
        peer.once('error', fail);
        conn.once('open', () => { clearTimeout(timer); peer.off('error', fail); resolve(wrap(peer, conn, { ownsPeer: true })); });
      });
    },
    destroy() { hostPeer?.destroy(); hostPeer = null; },
  };
}

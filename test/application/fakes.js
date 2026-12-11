// Versões falsas das portas: um "par" de canais ligados em memória.
export function channelPair() {
  const mk = (id) => ({ id, msg: [], close: [], stream: [], closed: false, sent: [] });
  const a = mk('host'), b = mk('viewer');
  const api = (me, other) => ({
    remoteId: other.id,
    sent: me.sent,
    send(m) { if (me.closed) return; me.sent.push(m); queueMicrotask(() => other.msg.forEach((f) => f(structuredClone(m)))); },
    onMessage(f) { me.msg.push(f); },
    onClose(f) { me.close.push(f); },
    sendStream(s) { queueMicrotask(() => other.stream.forEach((f) => f(s))); },
    onStream(f) { me.stream.push(f); },
    replaced: [],
    replaceStream(s) { this.replaced.push(s); },
    async fingerprints() { return { local: me.id === 'host' ? 'AA' : 'BB', remote: me.id === 'host' ? 'BB' : 'AA' }; },
    close() {
      if (me.closed) return;
      me.closed = other.closed = true;
      queueMicrotask(() => { me.close.forEach((f) => f()); other.close.forEach((f) => f()); });
    },
  });
  return { host: api(a, b), viewer: api(b, a) };
}

export function fakeSignaling() {
  let incoming = null;
  return {
    listened: null, destroyed: false,
    async listen(id) { this.listened = id; },
    onIncoming(cb) { incoming = cb; },
    async connect() { throw new Error('não usado'); },
    destroy() { this.destroyed = true; },
    deliver(ch) { incoming(ch); },
  };
}

export const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

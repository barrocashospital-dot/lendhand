import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHostSession } from '../../src/application/hostSession.js';
import { channelPair, fakeSignaling, tick } from './fakes.js';

function setup({ consent = async () => true, consentTimeoutMs = 60000 } = {}) {
  const signaling = fakeSignaling();
  const executed = [], released = [], states = [];
  const screen = { capture: async () => 'STREAM', release: (s) => released.push(s) };
  const host = createHostSession({
    signaling, screen, input: { execute: (c) => executed.push(c) },
    askConsent: consent, consentTimeoutMs, onState: (s, d) => states.push([s, d]),
  });
  return { signaling, executed, released, states, host };
}

test('escuta no id certo', async () => {
  const { host, signaling } = setup();
  await host.start('482 913 507');
  assert.equal(signaling.listened, 'ajudaremota-482913507');
  assert.equal(host.state, 'waiting');
});

test('aceite: transmite, executa comando válido e ignora inválido', async () => {
  let asked;
  const { host, signaling, executed, states } = setup({ consent: async ({ name }) => { asked = name; return true; } });
  await host.start('482913507');
  const { host: h, viewer: v } = channelPair();
  const got = []; let stream;
  v.onMessage((m) => got.push(m.t)); v.onStream((s) => { stream = s; });
  signaling.deliver(h);
  v.send({ t: 'hello', name: 'Pedro' });
  await tick(40);
  assert.equal(asked, 'Pedro');
  assert.equal(host.state, 'connected');
  assert.equal(stream, 'STREAM');
  assert.deepEqual(got, ['accepted']);
  assert.ok(states.find(([s, d]) => s === 'connected' && /^[A-Z2-9]{4}$/.test(d.verification)));
  v.send({ t: 'move', x: 0.5, y: 0.5 });
  v.send({ t: 'exec', cmd: 'format c:' });
  await tick(40);
  assert.deepEqual(executed, [{ t: 'move', x: 0.5, y: 0.5 }]);
});

test('recusa: avisa e volta a esperar, sem capturar tela', async () => {
  const { host, signaling, executed } = setup({ consent: async () => false });
  await host.start('482913507');
  const { host: h, viewer: v } = channelPair();
  const got = []; v.onMessage((m) => got.push(m.t));
  signaling.deliver(h);
  v.send({ t: 'hello', name: 'X' });
  await tick(40);
  assert.deepEqual(got, ['denied']);
  assert.equal(host.state, 'waiting');
  v.send({ t: 'move', x: 0, y: 0 });
  await tick(40);
  assert.deepEqual(executed, []);
});

test('sem resposta: recusa automática após o tempo limite', async () => {
  let aborted = false;
  const { host, signaling } = setup({
    consentTimeoutMs: 20,
    consent: ({ signal }) => new Promise(() => signal.addEventListener('abort', () => { aborted = true; })),
  });
  await host.start('482913507');
  const { host: h, viewer: v } = channelPair();
  const got = []; v.onMessage((m) => got.push(m.t));
  signaling.deliver(h);
  v.send({ t: 'hello', name: 'X' });
  await tick(60);
  assert.deepEqual(got, ['denied']);
  assert.ok(aborted);
  assert.equal(host.state, 'waiting');
});

test('queda de conexão: libera a tela e volta a esperar', async () => {
  const { host, signaling, released } = setup();
  await host.start('482913507');
  const { host: h, viewer: v } = channelPair();
  signaling.deliver(h);
  v.send({ t: 'hello', name: 'X' });
  await tick(40);
  assert.equal(host.state, 'connected');
  v.close();
  await tick(40);
  assert.deepEqual(released, ['STREAM']);
  assert.equal(host.state, 'waiting');
});

test('segundo pedido durante sessão recebe "ocupado"', async () => {
  const { host, signaling } = setup();
  await host.start('482913507');
  const p1 = channelPair(); signaling.deliver(p1.host);
  p1.viewer.send({ t: 'hello', name: 'A' });
  await tick(40);
  const p2 = channelPair(); const got = []; p2.viewer.onMessage((m) => got.push(m.t));
  signaling.deliver(p2.host);
  await tick(40);
  assert.deepEqual(got, ['busy']);
  assert.equal(host.state, 'connected');
});

test('encerrar pelo botão avisa o outro lado', async () => {
  const { host, signaling } = setup();
  await host.start('482913507');
  const { host: h, viewer: v } = channelPair();
  const got = []; v.onMessage((m) => got.push(m.t));
  signaling.deliver(h);
  v.send({ t: 'hello', name: 'X' });
  await tick(40);
  host.endSession();
  await tick(40);
  assert.ok(got.includes('bye'));
  assert.equal(host.state, 'waiting');
  host.stop();
  assert.equal(signaling.destroyed, true);
  assert.equal(host.state, 'idle');
});

test('tela do UAC: avisa quem ajuda e recaptura quando ela fecha', async () => {
  const signaling = fakeSignaling();
  let n = 0; const released = [];
  const screen = { capture: async () => `STREAM${++n}`, release: (s) => released.push(s) };
  const host = createHostSession({ signaling, screen, input: { execute() {} }, askConsent: async () => true });
  await host.start('482913507');
  const { host: h, viewer: v } = channelPair();
  const got = []; v.onMessage((m) => got.push(m));
  signaling.deliver(h);
  v.send({ t: 'hello', name: 'X' });
  await tick(40);
  await host.reportDesktop({ secure: true, adminWindow: false }, { secure: false, adminWindow: false });
  await host.reportDesktop({ secure: false, adminWindow: false }, { secure: true, adminWindow: false });
  await tick(40);
  assert.deepEqual(got.filter((m) => m.t === 'notice').map((m) => m.secure), [true, false]);
  assert.deepEqual(h.replaced, ['STREAM2']);
  assert.deepEqual(released, ['STREAM1']);
});

test('aviso fora de sessão é ignorado', async () => {
  const { host, signaling } = setup();
  await host.start('482913507');
  await host.reportDesktop({ secure: true, adminWindow: false }, {});
  assert.equal(host.state, 'waiting');
});

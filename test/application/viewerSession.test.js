import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createViewerSession } from '../../src/application/viewerSession.js';
import { channelPair, tick } from './fakes.js';

function setup(connectImpl) {
  const added = [], states = [];
  const viewer = createViewerSession({
    signaling: { connect: connectImpl },
    recents: { add: async (e) => { added.push(e); } },
    onState: (s, d) => states.push([s, d]),
  });
  return { viewer, added, states };
}

test('código inválido lança erro antes de conectar', async () => {
  const { viewer } = setup(async () => { throw new Error('não deveria'); });
  await assert.rejects(viewer.connect('123', 'Eu'), /9 dígitos/);
});

test('aceito: salva recente, recebe vídeo e envia comandos limpos', async () => {
  const pair = channelPair();
  let askedId;
  const { viewer, added, states } = setup(async (id) => { askedId = id; return pair.viewer; });
  const hostGot = [];
  pair.host.onMessage((m) => hostGot.push(m));
  await viewer.connect('482-913-507', 'Pedro');
  assert.equal(askedId, 'ajudaremota-482913507');
  assert.equal(viewer.state, 'waiting-accept');
  pair.host.sendStream('STREAM');
  pair.host.send({ t: 'accepted' });
  await tick(40);
  assert.equal(viewer.state, 'connected');
  assert.deepEqual(added, [{ code: '482913507' }]);
  const last = states.at(-1)[1];
  assert.equal(last.stream, 'STREAM');
  viewer.send({ t: 'move', x: 2, y: 0.5 });
  viewer.send({ t: 'evil' });
  await tick(40);
  assert.deepEqual(hostGot, [{ t: 'hello', name: 'Pedro' }, { t: 'move', x: 1, y: 0.5 }]);
});

test('recusado ou ocupado', async () => {
  for (const [msg, expected] of [['denied', 'denied'], ['busy', 'busy']]) {
    const pair = channelPair();
    const { viewer, added } = setup(async () => pair.viewer);
    await viewer.connect('482913507', 'Eu');
    pair.host.send({ t: msg });
    await tick(40);
    assert.equal(viewer.state, expected);
    assert.deepEqual(added, []);
  }
});

test('falha de conexão mostra erro', async () => {
  const { viewer, states } = setup(async () => { throw new Error('Código não encontrado ou PC desligado.'); });
  await viewer.connect('482913507', 'Eu');
  assert.equal(viewer.state, 'failed');
  assert.match(states.at(-1)[1].error, /não encontrado/);
});

test('outro lado encerra', async () => {
  const pair = channelPair();
  const { viewer } = setup(async () => pair.viewer);
  await viewer.connect('482913507', 'Eu');
  pair.host.send({ t: 'accepted' });
  await tick(40);
  pair.host.close();
  await tick(40);
  assert.equal(viewer.state, 'ended');
});

test('repassa avisos válidos só durante a sessão', async () => {
  const pair = channelPair();
  const notices = [];
  const viewer = createViewerSession({
    signaling: { connect: async () => pair.viewer }, recents: { add: async () => {} },
    onNotice: (n) => notices.push(n),
  });
  await viewer.connect('482913507', 'Eu');
  pair.host.send({ t: 'notice', secure: true, adminWindow: false }); // antes do aceite: ignorado
  await tick(40);
  pair.host.send({ t: 'accepted' });
  await tick(40);
  pair.host.send({ t: 'notice', secure: false, adminWindow: true });
  pair.host.send({ t: 'notice', secure: 'x', adminWindow: true });
  await tick(40);
  assert.deepEqual(notices, [{ t: 'notice', secure: false, adminWindow: true }]);
});

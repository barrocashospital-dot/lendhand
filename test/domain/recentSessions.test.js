import { test } from 'node:test';
import assert from 'node:assert/strict';
import { upsertRecent, renameRecent, removeRecent, sanitizeRecents, MAX_RECENTS } from '../../src/domain/recentSessions.js';

const t1 = new Date('2026-01-01T00:00:00Z');
const t2 = new Date('2026-01-02T00:00:00Z');

test('adiciona no topo e mantém apelido antigo', () => {
  let l = upsertRecent([], { code: '111111111', name: 'PC do João' }, t1);
  l = upsertRecent(l, { code: '222222222' }, t1);
  l = upsertRecent(l, { code: '111 111 111' }, t2);
  assert.deepEqual(l.map((r) => r.code), ['111111111', '222222222']);
  assert.equal(l[0].name, 'PC do João');
  assert.equal(l[0].lastUsed, t2.toISOString());
});
test(`limita a ${MAX_RECENTS}`, () => {
  let l = [];
  for (let i = 0; i < 30; i++) l = upsertRecent(l, { code: String(100000000 + i) }, t1);
  assert.equal(l.length, MAX_RECENTS);
  assert.equal(l[0].code, '100000029');
});
test('renomeia e remove', () => {
  let l = upsertRecent([], { code: '111111111' }, t1);
  l = renameRecent(l, '111111111', '  Mãe ');
  assert.equal(l[0].name, 'Mãe');
  assert.deepEqual(removeRecent(l, '111111111'), []);
});
test('sanitiza lixo vindo do disco', () => {
  assert.deepEqual(sanitizeRecents('lixo'), []);
  const l = sanitizeRecents([{ code: '111111111', name: 5, lastUsed: 'x' }, { code: 'abc' }, null, { code: '111111111' }]);
  assert.equal(l.length, 1);
  assert.equal(l[0].name, '');
});

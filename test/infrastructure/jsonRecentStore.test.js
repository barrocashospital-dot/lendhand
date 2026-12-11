import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createJsonRecentStore } from '../../src/infrastructure/jsonRecentStore.js';
import { createSettingsStore } from '../../src/infrastructure/settingsStore.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ajr-'));

test('recentes persistem entre aberturas', () => {
  const dir = tmp();
  createJsonRecentStore(dir).add({ code: '482913507', name: 'Mãe' });
  const l = createJsonRecentStore(dir).list();
  assert.equal(l[0].name, 'Mãe');
});
test('arquivo corrompido vira lista vazia, sem travar', () => {
  const dir = tmp();
  fs.writeFileSync(path.join(dir, 'recentes.json'), '{ isso não é json');
  const s = createJsonRecentStore(dir);
  assert.deepEqual(s.list(), []);
  s.add({ code: '111111111' });
  assert.equal(s.list().length, 1);
});
test('código do PC é fixo e só muda quando pedido', () => {
  const dir = tmp();
  const a = createSettingsStore(dir).get().code;
  assert.match(a, /^[1-9]\d{8}$/);
  assert.equal(createSettingsStore(dir).get().code, a);
  const b = createSettingsStore(dir).newCode().code;
  assert.notEqual(b, a);
  assert.equal(createSettingsStore(dir).get().code, b);
});

test('tema salvo; valor inválido volta para "system"', () => {
  const dir = tmp();
  assert.equal(createSettingsStore(dir).get().theme, 'system');
  createSettingsStore(dir).setTheme('light');
  assert.equal(createSettingsStore(dir).get().theme, 'light');
  createSettingsStore(dir).setTheme('rosa');
  assert.equal(createSettingsStore(dir).get().theme, 'system');
});

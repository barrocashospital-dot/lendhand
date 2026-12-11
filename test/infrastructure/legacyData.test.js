import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { migrateLegacyData } from '../../src/infrastructure/legacyData.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'lh-'));

test('copia código e recentes da pasta antiga, sem apagar a antiga', () => {
  const root = tmp(), old = path.join(root, 'Ajuda Remota'), neu = path.join(root, 'Lendhand');
  fs.mkdirSync(old);
  fs.writeFileSync(path.join(old, 'config.json'), '{"code":"482913507"}');
  fs.writeFileSync(path.join(old, 'recentes.json'), '[]');
  assert.equal(migrateLegacyData(neu, [path.join(root, 'nada'), old]), old);
  assert.equal(JSON.parse(fs.readFileSync(path.join(neu, 'config.json'))).code, '482913507');
  assert.ok(fs.existsSync(path.join(neu, 'recentes.json')));
  assert.ok(fs.existsSync(path.join(old, 'config.json')));
});
test('não mexe quando já existem dados novos', () => {
  const root = tmp(), old = path.join(root, 'a'), neu = path.join(root, 'b');
  fs.mkdirSync(old); fs.mkdirSync(neu);
  fs.writeFileSync(path.join(old, 'config.json'), '{"code":"111111111"}');
  fs.writeFileSync(path.join(neu, 'config.json'), '{"code":"222222222"}');
  assert.equal(migrateLegacyData(neu, [old]), null);
  assert.equal(JSON.parse(fs.readFileSync(path.join(neu, 'config.json'))).code, '222222222');
});
test('sem pasta antiga: não faz nada', () => {
  const root = tmp();
  assert.equal(migrateLegacyData(path.join(root, 'b'), [path.join(root, 'a')]), null);
});

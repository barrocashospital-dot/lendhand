import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildElevatedScript } from '../../src/infrastructure/elevation.js';

test('espera a cópia antiga fechar antes de abrir a nova', () => {
  const s = buildElevatedScript({ exe: "C:\\Apps\\Ajuda Remota.exe", args: ['--host', '--name=Pedro Silva'], waitPids: [10, 20] });
  assert.ok(s.startsWith('Wait-Process -Id 10,20 -Timeout 30'));
  assert.ok(s.indexOf('Wait-Process') < s.indexOf('Start-Process'));
  assert.match(s, /-FilePath 'C:\\Apps\\Ajuda Remota\.exe'/);
  assert.match(s, /-ArgumentList '"--host"','"--name=Pedro Silva"'/);
});
test('escapa aspas simples no caminho', () => {
  const s = buildElevatedScript({ exe: "C:\\D'Ávila\\app.exe", args: [], waitPids: [] });
  assert.equal(s, "Start-Process -FilePath 'C:\\D''Ávila\\app.exe'");
});

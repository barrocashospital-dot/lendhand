import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateCommand } from '../../src/domain/inputCommands.js';
import { vkFor } from '../../src/domain/keymap.js';

test('aceita comandos válidos e limita coordenadas', () => {
  assert.deepEqual(validateCommand({ t: 'move', x: 1.5, y: -2 }), { t: 'move', x: 1, y: 0 });
  assert.deepEqual(validateCommand({ t: 'down', button: 2 }), { t: 'down', button: 2 });
  assert.deepEqual(validateCommand({ t: 'wheel', dx: 0, dy: -120.4 }), { t: 'wheel', dx: 0, dy: -120 });
  assert.deepEqual(validateCommand({ t: 'key', code: 'KeyA', down: true }), { t: 'key', code: 'KeyA', down: true });
});
test('descarta comando malformado ou malicioso', () => {
  const bad = [null, 'move', 42, [], {}, { t: 'exec', cmd: 'calc' }, { t: 'move', x: '1', y: 0 },
    { t: 'move', x: NaN, y: 0 }, { t: 'move', x: Infinity, y: 0 }, { t: 'down', button: 7 },
    { t: 'wheel', dx: 0, dy: 99999 }, { t: 'key', code: 'Shutdown', down: true },
    { t: 'key', code: 'KeyA', down: 'yes' }, { t: '__proto__' }];
  for (const b of bad) assert.equal(validateCommand(b), null, JSON.stringify(b));
});
test('remove campos extras', () => {
  assert.deepEqual(validateCommand({ t: 'up', button: 0, evil: 1 }), { t: 'up', button: 0 });
});
test('tabela de teclas', () => {
  assert.deepEqual(vkFor('KeyA'), { vk: 0x41, extended: false });
  assert.deepEqual(vkFor('ArrowUp'), { vk: 0x26, extended: true });
  assert.equal(vkFor('Nada'), null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateCode, normalizeCode, formatCode, peerIdFor } from '../../src/domain/accessCode.js';

test('gera 9 dígitos sem zero à esquerda', () => {
  assert.equal(generateCode(() => 0), '100000000');
  for (let i = 0; i < 200; i++) assert.match(generateCode(), /^[1-9]\d{8}$/);
});
test('normaliza espaços, pontos e traços', () => {
  assert.equal(normalizeCode(' 482 913-507 '), '482913507');
  assert.equal(normalizeCode('482.913.507'), '482913507');
});
test('recusa tamanho errado ou letras', () => {
  for (const bad of ['', '12345678', '1234567890', '48291350a', null, undefined]) {
    assert.throws(() => normalizeCode(bad), /9 dígitos/);
  }
});
test('formata e monta o id do broker', () => {
  assert.equal(formatCode('482913507'), '482 913 507');
  assert.equal(peerIdFor('482 913 507'), 'ajudaremota-482913507');
});

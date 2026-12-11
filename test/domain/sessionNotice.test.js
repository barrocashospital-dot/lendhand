import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateNotice } from '../../src/domain/sessionNotice.js';

test('aceita aviso válido e remove extras', () => {
  assert.deepEqual(validateNotice({ t: 'notice', secure: true, adminWindow: false, x: 1 }), { t: 'notice', secure: true, adminWindow: false });
});
test('recusa aviso malformado', () => {
  for (const b of [null, {}, { t: 'notice' }, { t: 'notice', secure: 'sim', adminWindow: false }, { t: 'move', secure: true, adminWindow: true }]) {
    assert.equal(validateNotice(b), null);
  }
});

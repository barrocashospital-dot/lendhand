import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verificationCode, fingerprintFromSdp } from '../../src/domain/verification.js';

test('mesmo código nos dois lados, independente da ordem', async () => {
  const a = 'AA:BB:CC', b = 'DD:EE:FF';
  const x = await verificationCode(a, b);
  assert.equal(x, await verificationCode(b, a));
  assert.match(x, /^[A-HJ-NP-Z2-9]{4}$/);
});
test('chave diferente gera código diferente', async () => {
  assert.notEqual(await verificationCode('AA:BB:CC', 'DD:EE:FF'), await verificationCode('AA:BB:CC', 'DD:EE:00'));
});
test('lê fingerprint do SDP', () => {
  const sdp = 'v=0\r\na=fingerprint:sha-256 ab:cd:EF\r\n';
  assert.equal(fingerprintFromSdp(sdp), 'AB:CD:EF');
  assert.equal(fingerprintFromSdp('v=0'), null);
});

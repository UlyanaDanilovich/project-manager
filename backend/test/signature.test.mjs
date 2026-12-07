import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

test('EC secp521r1 + SHA3-512 sign & verify integrity check', () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', {
    namedCurve: 'secp521r1'
  });

  const payload = JSON.stringify({
    project: 'sf_project-manager',
    event: 'audit_record',
    data: 'ci_test_payload'
  });

  const signature = crypto.sign('sha3-512', Buffer.from(payload, 'utf8'), privateKey);

  assert.equal(
    crypto.verify('sha3-512', Buffer.from(payload, 'utf8'), publicKey, signature),
    true
  );

  const tamperedPayload = payload.replace('ci_test_payload', 'tampered_payload');
  assert.equal(
    crypto.verify('sha3-512', Buffer.from(tamperedPayload, 'utf8'), publicKey, signature),
    false
  );
});

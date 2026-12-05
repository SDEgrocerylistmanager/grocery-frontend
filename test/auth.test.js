import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeJwtPayload, isExpired, tokenFromHash } from '../js/auth.js';

// A fake, unsigned JWT with the given claims
function fakeJwt(claims) {
    const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
    return `${encode({ alg: 'none' })}.${encode(claims)}.signature`;
}

test('tokenFromHash reads the access token the SSO service puts in the hash', () => {
    const hash = '#access_token=abc.def.ghi&id_token=x&token_type=Bearer&expires_in=300';
    assert.equal(tokenFromHash(hash), 'abc.def.ghi');
});

test('tokenFromHash ignores page routes and empty hashes', () => {
    assert.equal(tokenFromHash('#/lists/3'), null);
    assert.equal(tokenFromHash(''), null);
    assert.equal(tokenFromHash('#access_token='), null);
});

test('decodeJwtPayload reads claims, including non-ASCII ones', () => {
    const token = fakeJwt({ sub: 'u1', preferred_username: 'Niccolò', exp: 100 });
    assert.deepEqual(decodeJwtPayload(token), { sub: 'u1', preferred_username: 'Niccolò', exp: 100 });
});

test('decodeJwtPayload returns null for garbage', () => {
    assert.equal(decodeJwtPayload('not-a-jwt'), null);
    assert.equal(decodeJwtPayload('a.!!!.c'), null);
});

test('isExpired compares exp with the current time', () => {
    const token = fakeJwt({ exp: 1000 });
    assert.equal(isExpired(token, 999), false);
    assert.equal(isExpired(token, 1000), true);
    assert.equal(isExpired(fakeJwt({ sub: 'no exp' }), 0), true);
});

test('logoutUrl goes through the SSO service', async () => {
    const { logoutUrl } = await import('../js/auth.js');
    assert.equal(logoutUrl(), 'http://localhost:8002/auth/logout');
});

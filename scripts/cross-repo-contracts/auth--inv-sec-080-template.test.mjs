// INV-SEC-080 template binding moved out of backend/src (INV-VERIFY-010): the
// backend-only receipt mount has no deploy/. The backend spec
// backend/src/auth/inv-sec-080-login-address-ceiling.spec.ts reads the fixture;
// this proves the fixture is exactly the real operator template.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { read } from './repo.mjs';

const fixture = JSON.parse(read('backend', 'src', 'auth', 'selfhost-template-login-budget.fixture.json'));
const template = {};
for (const line of read('deploy', 'selfhost', '.env.example').split('\n')) {
  const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (match) template[match[1]] = match[2];
}

describe('INV-SEC-080 operator template fixture', () => {
  it('the backend fixture equals every KEY=VALUE of deploy/selfhost/.env.example', () => {
    assert.ok(Object.keys(template).length > 0, 'template parsed to nothing');
    assert.deepEqual(fixture.env, template);
  });

  it('the template keeps the login budget the backend spec asserts and sets no pre-gate override', () => {
    assert.equal(template.AUTH_PASSWORD_LOGIN_SOURCE_LIMIT, '60');
    assert.equal(template.AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS, '60');
    assert.equal(template.RELEASE_PREGATE_LIMIT, undefined);
    assert.equal(template.RELEASE_PREGATE_TTL_MS, undefined);
  });
});

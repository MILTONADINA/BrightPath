// P5: execute the repository generator and Compose parser; never print generated material.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHmac, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const root = fileURLToPath(new URL('../', import.meta.url));
const directory = mkdtempSync(join(tmpdir(), 'bp-job-p5-contract-'));
after(() => rmSync(directory, { recursive: true }));
const file = join(directory, 'stack.env');
const generated = spawnSync('bash', [join(root, 'generate-secrets.sh'), file], {
  encoding: 'utf8',
});
assert.equal(generated.status, 0, 'repository secret generator must complete');
const original = readFileSync(file, 'utf8');
const values = parseEnv(original);
const signingKeys = JSON.parse(values.JWT_KEYS);
const verificationKeys = JSON.parse(values.JWT_JWKS).keys;
const signingKey = signingKeys.find((key) => key.key_ops.includes('sign'));
const publicKey = verificationKeys.find((key) => key.kty === 'EC');

function compose(envFile, extra = {}) {
  const result = spawnSync(
    'docker',
    [
      'compose',
      '-f',
      join(root, 'docker-compose.yml'),
      '--env-file',
      envFile,
      'config',
      '--format',
      'json',
    ],
    { encoding: 'utf8', env: { PATH: process.env.PATH, HOME: process.env.HOME, ...extra } }
  );
  assert.equal(result.status, 0, 'Compose must render without printing its private configuration');
  return JSON.parse(result.stdout).services;
}

test('P5 generator restricts custody, refuses overwrite and emits no secret values', () => {
  assert.equal(statSync(directory).mode & 0o777, 0o700);
  assert.equal(statSync(file).mode & 0o777, 0o600);
  for (const secret of [
    values.JWT_SECRET,
    values.ANON_KEY,
    values.SERVICE_ROLE_KEY,
    signingKey.d,
  ]) {
    assert.ok(secret.length > 20);
    assert.equal(
      (generated.stdout + generated.stderr).includes(secret),
      false,
      'generated secret leaked'
    );
  }
  const again = spawnSync('bash', [join(root, 'generate-secrets.sh'), file], { encoding: 'utf8' });
  assert.equal(again.status, 1);
  assert.match(again.stderr, /refusing to overwrite existing/);
  assert.equal(
    readFileSync(file, 'utf8') === original,
    true,
    'refusal must leave the existing file unchanged'
  );
});

test('P5 exactly one ES256 P-256 signer matches the public verification key and rejects tampering', () => {
  assert.equal(signingKeys.filter((key) => key.key_ops.includes('sign')).length, 1);
  assert.equal(signingKey.alg, 'ES256');
  assert.equal(signingKey.crv, 'P-256');
  assert.equal(publicKey.kid === signingKey.kid, true);
  assert.equal(
    verificationKeys.every((key) => !('d' in key)),
    true
  );
  const payload = Buffer.from('P5 synthetic token signing contract');
  const signature = sign('sha256', payload, {
    key: createPrivateKey({ key: signingKey, format: 'jwk' }),
    dsaEncoding: 'ieee-p1363',
  });
  const options = {
    key: createPublicKey({ key: publicKey, format: 'jwk' }),
    dsaEncoding: 'ieee-p1363',
  };
  assert.equal(verify('sha256', payload, options, signature), true);
  assert.equal(verify('sha256', Buffer.from('altered'), options, signature), false);
});

test('P5 anon and service-role keys remain HS256 under the internal verify-only HMAC key', () => {
  const legacy = verificationKeys.find((key) => key.kty === 'oct');
  assert.deepEqual(legacy.key_ops, ['verify']);
  assert.equal(Buffer.from(legacy.k, 'base64url').equals(Buffer.from(values.JWT_SECRET)), true);
  for (const [name, role] of [
    ['ANON_KEY', 'anon'],
    ['SERVICE_ROLE_KEY', 'service_role'],
  ]) {
    const [header, payload, signature] = values[name].split('.');
    assert.equal(JSON.parse(Buffer.from(header, 'base64url')).alg, 'HS256');
    assert.equal(JSON.parse(Buffer.from(payload, 'base64url')).role, role);
    const expected = createHmac('sha256', Buffer.from(legacy.k, 'base64url'))
      .update(`${header}.${payload}`)
      .digest('base64url');
    assert.equal(signature === expected, true, 'service signature must verify');
  }
});

test('P5 Compose wires auth signing, REST and Storage verification without giving the backend a shared secret', () => {
  const services = compose(file);
  assert.equal(services.auth.environment.GOTRUE_JWT_KEYS === values.JWT_KEYS, true);
  assert.equal(services.rest.environment.PGRST_JWT_SECRET === values.JWT_JWKS, true);
  assert.equal(services.storage.environment.JWT_JWKS === values.JWT_JWKS, true);
  assert.equal(services.backend.environment.AUTH_JWKS_VALIDATION, 'enforce');
  assert.equal('SUPABASE_JWT_SECRET' in services.backend.environment, false);
  for (const [name, service] of Object.entries(services)) {
    if (name === 'auth') continue;
    assert.equal(
      JSON.stringify(service).includes(signingKey.d),
      false,
      `${name} received the private signer`
    );
  }
  assert.equal(services['api-gw'].environment.ANON_KEY === values.ANON_KEY, true);
  assert.equal(services['api-gw'].environment.SERVICE_ROLE_KEY === values.SERVICE_ROLE_KEY, true);
});

test('P5 missing signing material is invalid rather than an empty GoTrue array that falls back to HS256', () => {
  const services = compose('/dev/null');
  assert.throws(() => JSON.parse(services.auth.environment.GOTRUE_JWT_KEYS), SyntaxError);
  assert.throws(() => JSON.parse(services.storage.environment.JWT_JWKS), SyntaxError);
  assert.ok(services.rest.environment.PGRST_JWT_SECRET.length < 32);
  assert.equal(services.backend.environment.AUTH_JWKS_VALIDATION, 'enforce');
});

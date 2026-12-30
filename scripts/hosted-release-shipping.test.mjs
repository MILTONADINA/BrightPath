import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { prepare, verify } from '../backend/scripts/hosted-release-root.mjs';
const req = createRequire(import.meta.url);
const shipping = req('../backend/scripts/hosted-release-root.cjs');
const BACKEND = resolve('backend');
const STAGING = mkdtempSync(join(tmpdir(), 'bp-hosted-shipping-'));
const PUBLIC = join(STAGING, 'public');
const BUNDLE = join(STAGING, 'function');

function fixture() {
  const owner = generateKeyPairSync('ed25519'),
    root = generateKeyPairSync('ed25519');
  const key = (id, pair, roles) => ({
    key_id: id,
    algorithm: 'ed25519',
    public_key: pair.publicKey.export({ type: 'spki', format: 'der' }).toString('base64'),
    roles,
    revoked: false,
  });
  const request = {
    policy_version: 1,
    target: {
      kind: 'SELF_HOSTED',
      instance_id: 'hosted-shipping-fixture',
      environment: 'practice-hosted-shipping',
    },
    keys: [
      key('practice-owner', owner, ['ARTIFACT_SIGNER', 'PROFILE_SIGNER', 'OWNER_APPROVER']),
      key('practice-root', root, ['RECOVERY_ROOT', 'OWNER_APPROVER']),
    ],
    quorum: {
      ADMIT_ARTIFACT: { role: 'ARTIFACT_SIGNER', threshold: 1 },
      ADMIT_PROFILE: { role: 'PROFILE_SIGNER', threshold: 1 },
      APPROVE_WIDENING: { role: 'OWNER_APPROVER', threshold: 1 },
    },
    key_registry_root: 'practice-registry',
    recovery_root: 'practice-root',
    max_clock_skew_ms: 5000,
    owner_ref: 'practice-owner-reference',
    issued_at: new Date().toISOString(),
    idempotency_key: 'practice-shipping-boot-v1',
    artifact_manifest_id: 'practice-shipping-artifact',
    client_contracts: ['portal@practice'],
  };
  prepare(PUBLIC, request);
  for (const [name, signer, id] of [
    ['boot-receipt', root, 'practice-root'],
    ['artifact-manifest', owner, 'practice-owner'],
  ]) {
    const body = shipping.readJson(join(PUBLIC, `${name}.body.json`));
    const payload = readFileSync(join(PUBLIC, `${name}.payload`));
    // Disposable test-only signatures, reserved practice namespace; NEVER a hosted owner act.
    const envelope = {
      body,
      signatures: [
        {
          key_id: id,
          algorithm: 'ed25519',
          signature: sign(null, payload, signer.privateKey).toString('base64'),
        },
      ],
    };
    writeFileSync(join(PUBLIC, `${name}.json`), shipping.canonical(envelope), { mode: 0o444 });
  }
  const env = {
    NODE_ENV: 'production',
    // A hosted deployment configures the scheduler credential; readiness is down without it
    // (CRON_SECRET_NOT_CONFIGURED). A fresh random value per run, never a fixed literal.
    CRON_SECRET: randomBytes(24).toString('hex'),
    BRIGHTPATH_RELEASE_PRACTICE_STACK: 'practice-evidence-only-never-ac-012',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: request.target.instance_id,
    BRIGHTPATH_RELEASE_ENVIRONMENT: request.target.environment,
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: shipping.digest(
      readFileSync(join(PUBLIC, 'boot-policy.json'))
    ),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: shipping.digest(
      readFileSync(join(PUBLIC, 'boot-receipt.json'))
    ),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: 'practice-root',
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: request.keys[1].public_key,
  };
  return { request, env };
}

function stage() {
  mkdirSync(BUNDLE);
  for (const file of ['vercel.json', 'apps/marketing/vercel.json', 'backend/vercel.json']) {
    assert.deepEqual(shipping.readJson(resolve(file)).git, { deploymentEnabled: { main: false } }, file);
  }
  const config = shipping.readJson(join(BACKEND, 'vercel.json'));
  const include = config.functions['api/index.js'].includeFiles;
  assert.ok(include.startsWith('{') && include.endsWith('}'));
  for (const pattern of include.slice(1, -1).split(',')) {
    const name = pattern.replace(/\/\*\*$/, '');
    const destination = join(BUNDLE, name);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(name === 'release-root' ? PUBLIC : join(BACKEND, name), destination, {
      recursive: true,
    });
  }
  assert.ok(existsSync(join(BUNDLE, 'api/index.js')));
  assert.ok(existsSync(join(BUNDLE, 'package.json')));
  assert.ok(existsSync(join(BUNDLE, 'release-control-acceptance/README.md')));
  symlinkSync(join(BACKEND, 'node_modules'), join(BUNDLE, 'node_modules'), 'dir');
}

async function bootHttp(env) {
  Object.assign(process.env, env);
  const load = (name) => req(join(BUNDLE, 'dist', name));
  const { Module, Controller, Get } = req(join(BACKEND, 'node_modules/@nestjs/common'));
  const { NestFactory, Reflector } = req(join(BACKEND, 'node_modules/@nestjs/core'));
  const { PrismaService } = load('prisma/prisma.service');
  const { CacheService } = load('cache/cache.service');
  const { HealthController, CRON_AUTHENTICATION_HEALTH } = load('common/health.controller');
  // The shipped controller takes the cron-authentication check by injection (CommonModule provides it);
  // the probe module wires the same shipped function, so the readiness body is the production one.
  const { cronAuthenticationHealth } = load('common/cron-authentication-health.helper');
  const { ReleaseAdmissionGuard } = load('common/guards/release-admission.guard');
  const { ReleaseAuthorityGate } = load('release-authority/release-authority-gate.service');
  const { bootReleaseAuthority } = load('release-authority/release-authority-boot.provider');
  let recorded = null;
  // Explicit database double: this is a compiled production boot/HTTP boundary
  // proof, not a migration replay or a complete hosted/provider journey.
  const db = {
    $queryRaw: async () => [{ now: new Date() }],
    release_authority_boot_installations: {
      findUnique: async () => recorded,
      findFirst: async () => recorded,
    },
  };
  const source = await bootReleaseAuthority(
    db,
    {
      record: async (candidate) => {
        recorded = candidate;
        return { ok: true, replay: false };
      },
    },
    env
  );
  class ProductProbe {
    read() {
      throw new Error('unreleased handler reached');
    }
  }
  Controller('shipping-product-probe')(ProductProbe);
  Get()(
    ProductProbe.prototype,
    'read',
    Object.getOwnPropertyDescriptor(ProductProbe.prototype, 'read')
  );
  class BootModule {}
  Module({
    controllers: [HealthController, ProductProbe],
    providers: [
      { provide: PrismaService, useValue: db },
      { provide: CacheService, useValue: { isAvailable: () => true } },
      { provide: CRON_AUTHENTICATION_HEALTH, useValue: cronAuthenticationHealth },
    ],
  })(BootModule);
  const app = await NestFactory.create(BootModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  const store = {
    snapshot: async () => {
      throw new Error('no enabled profile in fixture');
    },
  };
  app.useGlobalGuards(
    new ReleaseAdmissionGuard(
      new Reflector(),
      undefined,
      undefined,
      new ReleaseAuthorityGate(store, source)
    )
  );
  await app.listen(0, '127.0.0.1');
  return { app, url: await app.getUrl(), source };
}

test('production-mode shipped release-root verifies, boots and serves readiness; missing root gives the registered 503', async () => {
  const saved = { ...process.env };
  const f = fixture();
  stage();
  assert.ok(existsSync(join(BUNDLE, 'release-root/boot-receipt.json')));
  await verify(join(BUNDLE, 'release-root'), f.env, BUNDLE);
  assert.deepEqual(shipping.configureHostedReleaseRoot(f.env, BUNDLE), []);
  const installed = await bootHttp(f.env);
  try {
    assert.notEqual(installed.source.policy_bytes, null);
    const response = await fetch(`${installed.url}/api/v1/health/detailed`);
    const body = await response.json();
    assert.equal(response.status, 200, JSON.stringify(body));
    assert.equal(body.checks.releaseAuthority.status, 'up');
    const product = await fetch(`${installed.url}/api/v1/shipping-product-probe`);
    assert.equal(product.status, 503);
    assert.equal((await product.json()).code, 'RELEASE_AUTHORITY_UNAVAILABLE');
  } finally {
    await installed.app.close();
  }
  renameSync(join(BUNDLE, 'release-root'), join(BUNDLE, 'absent-root'));
  try {
    assert.deepEqual(shipping.configureHostedReleaseRoot(f.env, BUNDLE), [
      'HOSTED_RELEASE_ROOT_MISSING',
    ]);
    const missing = await bootHttp(f.env);
    try {
      assert.equal(missing.source.policy_bytes, null);
      const response = await fetch(`${missing.url}/api/v1/health/detailed`);
      assert.equal(response.status, 503);
      assert.equal((await response.json()).checks.releaseAuthority.status, 'down');
      const product = await fetch(`${missing.url}/api/v1/shipping-product-probe`);
      assert.equal(product.status, 503);
      assert.equal((await product.json()).code, 'RELEASE_AUTHORITY_UNAVAILABLE');
    } finally {
      await missing.app.close();
    }
  } finally {
    renameSync(join(BUNDLE, 'absent-root'), join(BUNDLE, 'release-root'));
    process.env = saved;
  }
  console.log(
    'HOSTED_BOOT_HTTP_BOUNDARY production=true installed_readiness=200 missing_readiness=503 missing_product=503 database=double'
  );
});

test('signature directory cannot change provenance, but changed built bytes and allow-list fail the shipping check', () => {
  const root = join(BUNDLE, 'release-root');
  assert.deepEqual(shipping.verifyBuild(BUNDLE, root).allowlist, shipping.buildAllowlist(BUNDLE));
  writeFileSync(join(root, 'unsigned-note.txt'), 'not a build input');
  shipping.verifyBuild(BUNDLE, root);
  const file = join(BUNDLE, 'dist/serverless.js'),
    original = readFileSync(file);
  try {
    writeFileSync(file, Buffer.concat([original, Buffer.from('\n// mutation\n')]));
    assert.throws(() => shipping.verifyBuild(BUNDLE, root), /HOSTED_BUILD_DIGEST_MISMATCH/);
  } finally {
    writeFileSync(file, original);
  }
  const allow = join(root, 'build-allowlist.json'),
    bytes = readFileSync(allow);
  chmodSync(allow, 0o644);
  try {
    writeFileSync(allow, '[]', { mode: 0o444 });
    assert.throws(() => shipping.verifyBuild(BUNDLE, root), /HOSTED_ALLOWLIST_MISMATCH/);
  } finally {
    writeFileSync(allow, bytes);
    chmodSync(allow, 0o444);
  }
});

test('missing independent pins and a Vercel runtime refuse the practice-signed root', async () => {
  const env = {
    NODE_ENV: 'production',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'hosted-shipping-fixture',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'practice-hosted-shipping',
  };
  await assert.rejects(
    verify(join(BUNDLE, 'release-root'), env, BUNDLE),
    /PRODUCTION_BOOT_INSTALLATION_INVALID/
  );
  const root = join(BUNDLE, 'release-root');
  Object.assign(env, {
    VERCEL: '1',
    VERCEL_ENV: 'production',
    VERCEL_PROJECT_ID: 'prj_fixture',
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: shipping.digest(
      readFileSync(join(root, 'boot-policy.json'))
    ),
  });
  await assert.rejects(verify(root, env, BUNDLE), /DEPLOYMENT_TARGET_NOT_BOUND/);
});

test('the build refuses a missing signed manifest and an invalid artifact signature, and runtime refuses a conflicting allow-list', async () => {
  const root = join(BUNDLE, 'release-root');
  const policy = shipping.readJson(join(root, 'boot-policy.json'));
  const env = {
    NODE_ENV: 'production',
    BRIGHTPATH_RELEASE_PRACTICE_STACK: 'practice-evidence-only-never-ac-012',
    BRIGHTPATH_SELF_HOSTED_INSTANCE_ID: 'hosted-shipping-fixture',
    BRIGHTPATH_RELEASE_ENVIRONMENT: 'practice-hosted-shipping',
    BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST: shipping.digest(
      readFileSync(join(root, 'boot-policy.json'))
    ),
    BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST: shipping.digest(
      readFileSync(join(root, 'boot-receipt.json'))
    ),
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: 'practice-root',
    BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: policy.keys[1].public_key,
  };
  const manifest = join(root, 'artifact-manifest.json');
  const original = readFileSync(manifest);
  renameSync(manifest, `${manifest}.absent`);
  try {
    await assert.rejects(verify(root, env, BUNDLE), /ENOENT/);
  } finally {
    renameSync(`${manifest}.absent`, manifest);
  }
  chmodSync(manifest, 0o644);
  const corrupted = JSON.parse(original.toString('utf8'));
  corrupted.signatures[0].signature = Buffer.alloc(64).toString('base64');
  try {
    writeFileSync(manifest, shipping.canonical(corrupted));
    await assert.rejects(verify(root, env, BUNDLE), /BOOT_ARTIFACT_MANIFEST_SIGNATURE_INVALID/);
  } finally {
    chmodSync(manifest, 0o644);
    writeFileSync(manifest, original);
    chmodSync(manifest, 0o444);
  }
  const conflicting = { ...env, RELEASE_BUILD_ALLOWLIST_JSON: '[]' };
  assert.deepEqual(shipping.configureHostedReleaseRoot(conflicting, BUNDLE), [
    'HOSTED_RELEASE_ROOT_INVALID',
  ]);
  assert.equal(conflicting.BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE, undefined);
  await verify(root, env, BUNDLE);
});

test("the shipped owner-acceptance location carries the owner's verified receipt and refuses missing or invalid ones", () => {
  const acceptance = req(join(BUNDLE, 'dist/release-authority/release-control-acceptance.helper'));
  assert.equal(
    acceptance.AMENDMENT_RECEIPT_PATH,
    join(realpathSync(BUNDLE), 'release-control-acceptance/ADR-007-AMENDMENT-4.receipt')
  );
  // The owner's receipt (signed 2026-12-11, commit c543aecf4e) ships in the bundle and verifies there.
  assert.equal(acceptance.releaseControlAmendmentAccepted(), true);
  // Invalid TEST-only public material over the disposable bundle's copy, never the repository.
  writeFileSync(acceptance.AMENDMENT_RECEIPT_PATH, 'practice-invalid-not-owner-acceptance');
  writeFileSync(acceptance.AMENDMENT_SIGNATURE_PATH, 'practice-invalid-not-a-signature');
  try {
    assert.equal(acceptance.releaseControlAmendmentAccepted(), false);
  } finally {
    unlinkSync(acceptance.AMENDMENT_RECEIPT_PATH);
    unlinkSync(acceptance.AMENDMENT_SIGNATURE_PATH);
  }
  assert.equal(acceptance.releaseControlAmendmentAccepted(), false);
  console.log('HOSTED_ACCEPTANCE_SHIPPING included=true owner_receipt_verified=true missing_refused=true invalid_refused=true');
});

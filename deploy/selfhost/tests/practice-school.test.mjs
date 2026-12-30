import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, mkdirSync, statSync, existsSync, chmodSync } from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fixtureArtifact } from '../../../backend/scripts/pre-principal-response-fixture.mjs';
import { serveRoot, requestSchool } from '../practice/root-custody.mjs';

const require = createRequire(import.meta.url);
const { buildPracticeRoot } = require('../practice/practice-root-core.cjs');
const backend = resolve('backend/dist');
const ra = name => require(join(backend, 'release-authority', name));
const b = {
  canonical: ra('release-authority-canonical.helper'), manifest: ra('manifest-admission.helper'),
  verifier: ra('boot-policy-verifier.helper'), v2: ra('boot-policy-v2.helper'), v3: ra('boot-policy-v3.helper'),
  // Explicit stand-in until the parallel v4 policy job lands; not an installed policy proof.
  v4: { BOOT_POLICY_V4_SCHEMA: 'brightpath.release-boot-policy.v4',
    CONTROL_PLANE_V4_OPERATIONS: [...ra('boot-policy-v3.helper').CONTROL_PLANE_V3_OPERATIONS, 'control-plane:release-authority.change-cohort'] },
  controlDocument: ra('release-authority-control-document.helper'), ownerReceipt: ra('owner-receipt.helper'),
  receipt: ra('boot-installation-receipt.helper'), probe: ra('production-boot-probe.helper'),
  identity: ra('build-artifact-identity.helper'), types: ra('release-authority.types'), baseline: ra('practice-baseline-manifest.helper'),
  entries: require(join(backend, 'release-catalogue/release-catalogue.entries')).RELEASE_CATALOGUE_ENTRIES,
  listA: require(join(backend, 'auth/role-grants/first-school-role.catalogue')).LIST_A_OPERATION_IDS,
};
const tenant = '20000000-0000-4000-8000-00000000000a';
const school = '20000000-0000-4000-8000-0000000000b1';

test('INV-SEC-265 injected v4 root signs post-provision SCHOOL with original keys through its school CLI', async () => {
  const root = join(mkdtempSync(join(tmpdir(), 'bp-school-cli-')), 'root');
  mkdirSync(root, { mode: 0o700 });
  const built = buildPracticeRoot({ backend, instance: 'practice-school-cli', environment: 'practice-local',
    version: 4, 'boot-policy': 'v4', 'profile-contract-set': 'publication-school', omit: [],
    artifactRoot: fixtureArtifact({}).root, responseProofScript: resolve('backend/scripts/pre-principal-response-proof.mjs'),
  }, b, root);
  assert.equal(built.policy.schema, b.v4.BOOT_POLICY_V4_SCHEMA);
  assert.ok(built.policy.control_plane_operations.includes('control-plane:release-authority.change-cohort'));
  assert.equal(Object.keys(built.files).some(name => name.startsWith('school-') || name.startsWith('standin-')), false);
  const pin = built.policyDigest;
  const directory = join(mkdtempSync(join(tmpdir(), 'bp-socket-')), 'private');
  const mask = process.umask();
  const server = serveRoot(root, built, directory);
  try {
    assert.equal(process.umask(), mask);
    assert.equal(statSync(join(directory, 'signer.sock')).mode & 0o777, 0o600, 'creation is private before chmod');
    await new Promise((ok, no) => { server.once('listening', ok); server.once('error', no); });
    assert.equal(statSync(join(directory, 'signer.sock')).mode & 0o777, 0o600);
    assert.equal(statSync(directory).mode & 0o777, 0o700);
    assert.equal(existsSync(join(root, 'signer.sock')), false);
    const result = await new Promise((ok, no) => {
      const child = spawn(process.execPath, ['deploy/selfhost/practice/gen-practice-release-root.mjs', 'school', '--out', root, '--socket-dir', directory, '--tenant', tenant, '--school', school]);
      let stdout = '', stderr = '';
      child.stdout.on('data', b => { stdout += b; });
      child.stderr.on('data', b => { stderr += b; });
      child.once('error', no);
      child.once('exit', code => ok({ code, stdout, stderr }));
    });
    assert.equal(result.code, 0, result.stderr);
    assert.match(result.stdout, /PRACTICE_SCHOOL_SIGNED scope=provisioned private_file_reads=none boot_policy=unchanged/);
    const dir = join(root, 'schools', school);
    const profile = JSON.parse(readFileSync(join(dir, 'school-profile.signed.json'), 'utf8'));
    assert.deepEqual(profile.body.scope, { kind: 'SCHOOL', tenant_id: tenant, leaf_school_id: school });
    assert.equal(profile.signatures[0].key_id, built.keys.owner.key_id);
    const membership = readFileSync(join(dir, 'school-membership.json'), 'utf8');
    const change = readFileSync(join(dir, 'school-cohort-change.signed.json'), 'utf8');
    const parsed = b.controlDocument.parseCohortChange(change, membership, built.targetKey);
    assert.equal(parsed.ok, true);
    assert.equal(b.controlDocument.verifyControlSignature(b.controlDocument.COHORT_CHANGE_SCHEMA,
      parsed.raw, parsed.signatures, built.policy, new Set(), 'ROOT').ok, true);
    const receipt = JSON.parse(readFileSync(join(dir, 'school-widen.signed.json'), 'utf8')).body;
    assert.match(receipt.intent_id, /^sha256:[0-9a-f]{64}$/);
    assert.equal(built.policyDigest, pin);
    assert.equal(b.canonical.sha256Digest(built.files['boot-policy.json']), pin);
    const original = readFileSync(join(dir, 'school-profile.signed.json'), 'utf8');
    const repeated = await new Promise((ok, no) => {
      const child = spawn(process.execPath, ['deploy/selfhost/practice/gen-practice-release-root.mjs',
        'school', '--out', root, '--socket-dir', directory, '--tenant', tenant, '--school', school]);
      let stderr = '';
      child.stderr.on('data', chunk => { stderr += chunk; });
      child.once('error', no);
      child.once('exit', code => ok({ code, stderr }));
    });
    assert.equal(repeated.code, 1);
    assert.match(repeated.stderr, /Practice release root generation failed/);
    assert.equal(readFileSync(join(dir, 'school-profile.signed.json'), 'utf8'), original);
    console.log('INV-SEC-265_V4 module=injected-stand-in school_cli=verified cohort_signature=verified boot_policy=unchanged');
  } finally { await new Promise(ok => server.close(ok)); }
});

test('private signer refuses outside paths, broadened modes and non-school request envelopes', async () => {
  const parent = mkdtempSync(join(tmpdir(), 'bp-custody-'));
  const root = join(parent, 'root');
  mkdirSync(root, { mode: 0o700 });
  const directory = join(parent, 'private');
  let calls = 0;
  const server = serveRoot(root, { school: (tenant, school) => { calls++; return { tenant, school }; } }, directory);
  await new Promise((ok, no) => { server.once('listening', ok); server.once('error', no); });
  const exchange = raw => new Promise((ok, no) => {
    const socket = createConnection(join(directory, 'signer.sock'));
    let result = '';
    socket.on('connect', () => socket.write(raw));
    socket.on('data', chunk => { result += chunk; });
    socket.on('error', no);
    socket.on('close', () => ok(result));
  });
  try {
    assert.equal(statSync(join(directory, 'signer.sock')).mode & 0o777, 0o600);
    assert.throws(() => requestSchool(root, tenant, school), /ENOENT/);
    assert.match(await exchange('{"tenant":"test","school":"test","operation":"root"}\n'), /PRACTICE_SCHOOL_SIGNING_REFUSED/);
    assert.match(await exchange('{}\n{}\n'), /PRACTICE_SCHOOL_SIGNING_REFUSED/);
    assert.equal(await exchange('x'.repeat(1025)), '');
    assert.equal(calls, 0);
    chmodSync(directory, 0o755);
    assert.throws(() => requestSchool(directory, tenant, school), /PRACTICE_SIGNER_DIRECTORY_REFUSED/);
    chmodSync(directory, 0o700);
    chmodSync(join(directory, 'signer.sock'), 0o666);
    assert.throws(() => requestSchool(directory, tenant, school), /PRACTICE_SIGNER_SOCKET_MODE_REFUSED/);
    chmodSync(join(directory, 'signer.sock'), 0o600);
    assert.deepEqual(await requestSchool(directory, tenant, school), { tenant, school });
    assert.equal(calls, 1);
    chmodSync(root, 0o755);
    assert.throws(() => serveRoot(root, {}, join(parent, 'refused')), /PRACTICE_ROOT_PERMISSIONS_REFUSED/);
  } finally { await new Promise(ok => server.close(ok)); }
});

test('signer refuses readiness when chmod leaves an unsafe socket and requires explicit socket custody', () => {
  const parent = mkdtempSync(join(tmpdir(), 'bp-mode-refusal-'));
  const root = join(parent, 'root');
  mkdirSync(root, { mode: 0o700 });
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import fs from 'node:fs';
    import { syncBuiltinESMExports } from 'node:module';
    const chmod = fs.chmodSync;
    fs.chmodSync = path => chmod(path, 0o666);
    syncBuiltinESMExports();
    const { serveRoot } = await import('./deploy/selfhost/practice/root-custody.mjs');
    const server = serveRoot(${JSON.stringify(root)}, {}, ${JSON.stringify(join(parent, 'private'))});
    server.on('error', error => { console.error(error.message); process.exitCode = 1; });
    server.on('listening', () => server.close());
  `], { encoding: 'utf8', timeout: 10000 });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /PRACTICE_SIGNER_SOCKET_MODE_REFUSED/);
  assert.doesNotMatch(result.stdout, /PRACTICE_ROOT_SIGNER_READY/);
  const cli = spawnSync(process.execPath, ['deploy/selfhost/practice/gen-practice-release-root.mjs',
    '--backend', backend, '--out', join(parent, 'output'), '--instance', 'practice-test',
    '--environment', 'practice-test', '--profile-contract-set', 'publication-school', '--serve', 'true'],
  { encoding: 'utf8', timeout: 10000 });
  assert.equal(cli.status, 1);
  assert.match(cli.stderr, /PRACTICE_SIGNER_DIRECTORY_REQUIRED/);
  assert.equal(existsSync(join(parent, 'output')), false);
  const missingSchoolDirectory = spawnSync(process.execPath, ['deploy/selfhost/practice/gen-practice-release-root.mjs',
    'school', '--out', root, '--tenant', tenant, '--school', school], { encoding: 'utf8', timeout: 10000 });
  assert.equal(missingSchoolDirectory.status, 1);
  assert.match(missingSchoolDirectory.stderr, /PRACTICE_SCHOOL_SCOPE_INVALID/);
  assert.match(readFileSync('deploy/selfhost/practice/rehearsal.mjs', 'utf8'),
    /'school', '--out', '\/out\/root', '--socket-dir', '\/tmp\/practice-signer', '--tenant', provisioned.tenant_id, '--school', provisioned.organization_ids\[0\]/);
  assert.match(readFileSync('docs/deployment/HOSTED_RUNBOOK.md', 'utf8'),
    /'--serve',\s*'true',\s*'--socket-dir',\s*'\/tmp\/practice-signer'/);
  assert.match(readFileSync('deploy/selfhost/practice/README.md', 'utf8'),
    /docker exec "\$\{project\}-practice-signer" node \/gen\/gen-practice-release-root.mjs school --out \/out\/root --socket-dir \/tmp\/practice-signer/);
});

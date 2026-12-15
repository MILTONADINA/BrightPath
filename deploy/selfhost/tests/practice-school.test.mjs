import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, readFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { fixtureArtifact } from '../../../backend/scripts/pre-principal-response-fixture.mjs';
import { serveRoot } from '../practice/root-custody.mjs';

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
  const server = serveRoot(root, built);
  await new Promise((ok, no) => { server.once('listening', ok); server.once('error', no); });
  try {
    const result = await new Promise((ok, no) => {
      const child = spawn(process.execPath, ['deploy/selfhost/practice/gen-practice-release-root.mjs', 'school', '--out', root, '--tenant', tenant, '--school', school]);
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
    console.log('INV-SEC-265_V4 module=injected-stand-in school_cli=verified cohort_signature=verified boot_policy=unchanged');
  } finally { await new Promise(ok => server.close(ok)); }
});

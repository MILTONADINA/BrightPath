import { mkdtempSync } from '../../../scripts/test-temp-root.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, readFileSync, statSync, existsSync, symlinkSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../staging/gen-staging-release-root.sh', import.meta.url));
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const names = ['signing-key.pem', 'verification-key.pem', 'boot-policy.json', 'profile-manifest.json'];
const identityRows = [
  'BP-ACCOUNT-AGE-TRANSITION-001',
  'BP-ACCOUNT-CONTACT-001',
  'BP-ACCOUNT-MULTITENANT-001',
  'BP-ACCOUNT-STATUS-001',
  'BP-GUARDIAN-LINK-001',
  'BP-PAYER-LINK-001',
  'BP-PRINCIPAL-BIND-001',
  'BP-EMERGENCY-CONTACT-LINK-001',
  'BP-PICKUP-LINK-001',
  'BP-SPONSOR-LINK-001',
  'BP-INVITATION-ACCEPT-001',
  'BP-INVITATION-ISSUE-001',
];
const financeRows = [
  'BP-FEE-ITEM-001',
  'BP-FEE-POLICY-DRAFT-001',
  'BP-FEE-POLICY-PUBLISH-001',
  'BP-INVOICE-ISSUE-001',
  'BP-PAYMENT-ALLOCATE-001',
  'BP-PAYMENT-REVERSAL-001',
  'BP-FIN-MANUAL-SETTLEMENT-001',
  'BP-FIN-CORRECTION-001',
  'BP-FIN-VIEW-001',
  'BP-STATEMENT-VIEW-001',
];

function generate(requirements) {
  const directory = mkdtempSync(join(tmpdir(), 'bp-staging-generator-'));
  const result = spawnSync('bash', [script, directory, 'local-test', ...requirements], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const digest = result.stdout.match(/^RELEASE_BOOT_POLICY_SHA256=([a-f0-9]{64})$/m)?.[1];
  assert.ok(digest, 'the generator must print the exact-byte policy SHA-256');
  return { directory, digest, manifest: JSON.parse(readFileSync(join(directory, 'profile-manifest.json'), 'utf8')) };
}
function discard(directory) {
  for (const name of names) if (existsSync(join(directory, name))) unlinkSync(join(directory, name));
  rmdirSync(directory);
}
test('INV-AUTHZ-045 generator refuses paths inside the repository before writing', () => {
  const output = resolve(root, 'deploy/selfhost/staging/forbidden-generated-root');
  const result = spawnSync('bash', [script, output, 'local-test'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Refusing staging release root inside the git tree/);
  assert.equal(existsSync(output), false);
});
test('INV-AUTHZ-045 generator refuses a symlink into the repository', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bp-staging-symlink-'));
  const link = join(directory, 'repository');
  try {
    symlinkSync(root, link);
    const result = spawnSync('bash', [script, join(link, 'deploy/selfhost/staging/forbidden-generated-root'), 'local-test'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Refusing staging release root inside the git tree/);
  } finally {
    unlinkSync(link);
    rmdirSync(directory);
  }
});
test('INV-AUTHZ-045 generator writes restrictive files and refuses overwrite', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bp-staging-generator-'));
  try {
    const result = spawnSync('bash', [script, directory, 'local-test', 'BP-INVITATION-ISSUE-001'], { encoding: 'utf8' });
    assert.equal(result.status, 0);
    assert.equal(statSync(directory).mode & 0o777, 0o700);
    for (const name of names) assert.equal(statSync(join(directory, name)).mode & 0o777, 0o600);
    assert.equal(result.stdout.trim().split('\n').length, 5);
    assert.doesNotMatch(result.stdout, /BEGIN|PRIVATE KEY/);
    const again = spawnSync('bash', [script, directory, 'local-test'], { encoding: 'utf8' });
    assert.equal(again.status, 1);
    assert.match(again.stderr, /Refusing to overwrite/);
  } finally {
    for (const name of names) if (existsSync(join(directory, name))) unlinkSync(join(directory, name));
    rmdirSync(directory);
  }
});

test('INV-AUTHZ-045 generator refuses an existing output directory other users can write', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bp-staging-generator-'));
  try {
    chmodSync(directory, 0o777);
    const result = spawnSync('bash', [script, directory, 'local-test'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /not private/);
    assert.equal(existsSync(join(directory, 'signing-key.pem')), false);
  } finally {
    rmdirSync(directory);
  }
});

test('INV-AUTHZ-045 generator request list carries the FIRST_SCHOOL_PORTAL_V1 finance rows with the identity rows', () => {
  const { directory, manifest } = generate(['FIRST_SCHOOL_PORTAL_V1']);
  try {
    const admitted = manifest.payload.admitted_requirements;
    assert.deepEqual(admitted, [...identityRows, ...financeRows]);
    assert.deepEqual(Object.keys(manifest.payload.cells), admitted);
    for (const id of admitted) assert.equal(Object.values(manifest.payload.cells[id]).length, 13, id);
  } finally {
    discard(directory);
  }
});

test('INV-AUTHZ-045 generator refuses a requirement id outside the request list', () => {
  const result = spawnSync('bash', [script, join(tmpdir(), 'bp-unused-root'), 'local-test', 'BP-NOT-A-ROW-001'], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Refusing an unknown release requirement or profile: BP-NOT-A-ROW-001/);
});

test('INV-AUTHZ-045 verify refuses a tampered boot-policy byte against the printed SHA-256', () => {
  const { directory, digest } = generate(['FIRST_SCHOOL_PORTAL_V1']);
  try {
    const verified = spawnSync('bash', [script, '--verify', directory, digest], { encoding: 'utf8' });
    assert.equal(verified.status, 0, verified.stderr);
    assert.match(verified.stdout, /staging release root verified:/);
    const policy = readFileSync(join(directory, 'boot-policy.json'));
    const tampered = Buffer.from(policy);
    tampered[tampered.length - 2] ^= 0x01;
    writeFileSync(join(directory, 'boot-policy.json'), tampered, { mode: 0o600 });
    const refused = spawnSync('bash', [script, '--verify', directory, digest], { encoding: 'utf8' });
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /Refusing a boot policy whose bytes do not match the pinned SHA-256/);
  } finally {
    discard(directory);
  }
});

test('INV-AUTHZ-045 staging compose mounts the generated root read-only and sets the four absolute paths', () => {
  const staging = readFileSync(join(root, 'deploy/selfhost/docker-compose.staging.yml'), 'utf8');
  assert.match(staging, /RELEASE_BOOT_POLICY_FILE: \/run\/bp-release\/boot-policy\.json/);
  assert.match(staging, /RELEASE_PROFILE_MANIFEST_FILE: \/run\/bp-release\/profile-manifest\.json/);
  assert.match(staging, /RELEASE_BOOT_POLICY_SHA256: \$\{RELEASE_BOOT_POLICY_SHA256:\?/);
  assert.match(staging, /RELEASE_ENVIRONMENT_ID: \$\{RELEASE_ENVIRONMENT_ID:\?/);
  assert.match(staging, /source: \$\{BP_STAGING_RELEASE_ROOT:\?/);
  // Only the two public files are bound, each read-only; the root directory (which also holds
  // signing-key.pem) is never mounted (914f32fe96).
  assert.match(staging, /target: \/run\/bp-release\/boot-policy\.json\n\s+read_only: true/);
  assert.match(staging, /target: \/run\/bp-release\/profile-manifest\.json\n\s+read_only: true/);
  assert.doesNotMatch(staging, /target: \/run\/bp-release\/?\s*\n/);
  assert.doesNotMatch(staging, /signing-key\.pem:/);
  assert.match(staging, /create_host_path: false/);
  for (const file of ['docker-compose.yml', 'docker-compose.production.yml', 'deploy/selfhost/docker-compose.yml']) {
    const text = readFileSync(join(root, file), 'utf8');
    for (const name of ['RELEASE_BOOT_POLICY_FILE', 'RELEASE_BOOT_POLICY_SHA256', 'RELEASE_PROFILE_MANIFEST_FILE', 'RELEASE_ENVIRONMENT_ID', 'BP_STAGING_RELEASE_ROOT']) {
      assert.doesNotMatch(text, new RegExp(name), `${file} must not configure ${name}`);
    }
  }
});

test('INV-AUTHZ-045 verify refuses a tampered manifest whose Ed25519 signature no longer verifies', () => {
  const { directory, digest } = generate(['FIRST_SCHOOL_PORTAL_V1']);
  try {
    const path = join(directory, 'profile-manifest.json');
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    manifest.payload.profile_id = 'local-staging-tampered';
    writeFileSync(path, JSON.stringify(manifest), { mode: 0o600 });
    const refused = spawnSync('bash', [script, '--verify', directory, digest], { encoding: 'utf8' });
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /Refusing a profile manifest whose signature does not verify/);
  } finally {
    discard(directory);
  }
});

// The LIST_A token reads the first-school operation list from the role catalogue,
// so a regenerated staging root keeps admitting what the running stack admits.
// Staging only: the one reader of this root refuses it in a release-restricted
// runtime, and the APPLIES the generator writes for every cell (the finance rows
// with pending register cells included) means nothing anywhere else.
// BP-PAYER-LINK-001 is LIST_C_DISABLED on the identity register; naming it here
// admits it on a local staging stack and nowhere else (ledger BM-123).
const walked = readFileSync(new URL('./fixtures/staging-walked-ids.txt', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('BP-'));
const regeneration = ['LIST_A', 'BP-GUARDIAN-LINK-001', 'BP-PAYER-LINK-001'];

test('INV-AUTHZ-045 LIST_A regeneration differs from the walked staging ids in exactly two named ids, and verifies', () => {
  const { directory, digest, manifest } = generate(regeneration);
  try {
    const admitted = manifest.payload.admitted_requirements;
    assert.equal(walked.length, 57);
    assert.equal(new Set(admitted).size, admitted.length);
    // Added: on the first-school list, not yet named by the running stack.
    assert.deepEqual(admitted.filter((id) => !walked.includes(id)), ['BP-ENROLMENT-BATCH-001']);
    // Lost: not on the first-school list, and the staging loader drops it today.
    assert.deepEqual(walked.filter((id) => !admitted.includes(id)), ['BP-PRIVACY-RIGHTS-001']);
    const verified = spawnSync('bash', [script, '--verify', directory, digest], { encoding: 'utf8' });
    assert.equal(verified.status, 0, verified.stderr);
    assert.match(verified.stdout, new RegExp(`admitted_requirements=${admitted.length}$`, 'm'));
  } finally {
    discard(directory);
  }
});

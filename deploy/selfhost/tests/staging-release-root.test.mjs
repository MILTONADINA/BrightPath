import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, readFileSync, statSync, existsSync, symlinkSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../staging/gen-staging-release-root.sh', import.meta.url));
const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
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
  const names = ['signing-key.pem', 'verification-key.pem', 'boot-policy.json', 'profile-manifest.json'];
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

test('OWNER-INVITE-001 the local-staging profile admits issue and accept', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bp-staging-profile-'));
  const names = ['signing-key.pem', 'verification-key.pem', 'boot-policy.json', 'profile-manifest.json'];
  try {
    const result = spawnSync(
      'bash',
      [script, directory, 'local-test', '--profile=local-staging', 'BP-INVITATION-ISSUE-001'],
      { encoding: 'utf8' },
    );
    assert.equal(result.status, 0, result.stderr);
    // A profile changes only the admitted rows: the printed contract is unchanged.
    assert.equal(result.stdout.trim().split('\n').length, 5);
    const manifest = JSON.parse(readFileSync(join(directory, 'profile-manifest.json'), 'utf8'));
    assert.deepEqual(manifest.payload.admitted_requirements, [
      'BP-ACCOUNT-MULTITENANT-001',
      'BP-INVITATION-ACCEPT-001',
      'BP-INVITATION-ISSUE-001',
    ]);
    for (const row of manifest.payload.admitted_requirements) {
      assert.equal(Object.values(manifest.payload.cells[row]).length, 13);
      assert.ok(Object.values(manifest.payload.cells[row]).every((cell) => cell === 'APPLIES'));
    }
  } finally {
    for (const name of names) if (existsSync(join(directory, name))) unlinkSync(join(directory, name));
    rmdirSync(directory);
  }
});

test('INV-AUTHZ-045 generator refuses an unknown staging profile', () => {
  const directory = mkdtempSync(join(tmpdir(), 'bp-staging-profile-'));
  try {
    const result = spawnSync('bash', [script, directory, 'local-test', '--profile=nope'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Refusing an unknown staging release profile/);
    assert.equal(existsSync(join(directory, 'signing-key.pem')), false);
  } finally {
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

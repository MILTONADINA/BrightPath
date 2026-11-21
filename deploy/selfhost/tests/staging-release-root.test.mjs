import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, statSync, existsSync, symlinkSync, rmdirSync, unlinkSync } from 'node:fs';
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

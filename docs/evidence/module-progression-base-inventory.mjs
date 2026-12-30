// Reproduce inherited inventory drift on the launch commit, without changing the checkout.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, symlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = resolve(new URL('../..', import.meta.url).pathname);
const base = 'e88fb14150';
const scratch = mkdtempSync(join(process.env.TMPDIR, 'j165-inventory-'));
const shared = ['apps', 'supabase/functions', 'packages/shared'];
const own = ['backend/src', 'scripts/security-inventories.mjs', 'scripts/lib/security-inventory-scan.mjs', 'scripts/lib/outbound-site-census.mjs', 'docs/security/inventories'];
const unchanged = spawnSync('git', ['diff', '--name-only', base, '--', ...shared, ...own.slice(1)], { cwd: root, encoding: 'utf8' });
assert.equal(unchanged.status, 0);
assert.equal(unchanged.stdout, '');
console.log('PASS J165 R2 inventory inputs outside backend/src are unchanged from e88fb14150');
const archive = join(scratch, 'source.tar');
for (const [command, args] of [
  ['git', ['archive', `--output=${archive}`, base, ...own]],
  ['tar', ['-xf', archive, '-C', scratch]],
]) {
  const result = spawnSync(command, args, { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
}
for (const path of shared) {
  mkdirSync(resolve(scratch, path, '..'), { recursive: true });
  symlinkSync(join(root, path), join(scratch, path), 'dir');
}
const result = spawnSync(process.execPath, ['scripts/security-inventories.mjs', '--check'], { cwd: scratch, encoding: 'utf8' });
process.stdout.write(result.stdout);
process.stdout.write(result.stderr);
assert.equal(result.status, 1);
assert.equal(result.stderr.trim(), 'docs/security/inventories/crypto-inventory.json is stale: run node scripts/security-inventories.mjs --write');
console.log('PASS J165 R2 same stale crypto inventory failure reproduced on e88fb14150');

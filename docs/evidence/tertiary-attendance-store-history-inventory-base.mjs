// Prove the inventory red on the exact launch base without switching branches.
// The source-only archive excludes environment/credential files and never executes
// application code. Its checker reads source; it opens no database or network.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const base = 'd93a084c2e';
const subject = 'backend/src/assets/journeys/asj-alerts-page.helper.ts';
assert.equal(execFileSync('git', ['diff', '--name-only', base, '--', subject], { cwd: root, encoding: 'utf8' }), '');
console.log(`PASS inventory ownership: ${subject} is unchanged from ${base}`);
const paths = execFileSync('git', ['ls-tree', '-r', '--name-only', base, '--',
  'backend/src', 'supabase/functions', 'apps/portal/src', 'apps/portal/functions',
  'apps/portal/public', 'apps/marketing', 'packages/shared/src', 'apps/flutter/lib',
], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trim().split('\n')
  .filter(path => /\.(?:[cm]?[jt]sx?|dart)$/.test(path) && !path.split('/').some(part => part.startsWith('.env')));
paths.push('scripts/security-inventories.mjs', 'scripts/lib/security-inventory-scan.mjs',
  'scripts/lib/outbound-site-census.mjs', 'docs/security/inventories/crypto-inventory.json',
  'docs/security/inventories/egress-inventory.json');
const scratch = mkdtempSync(join(process.env.TMPDIR, 'tertiary-store-r5-inventory-base-'));
for (let index = 0; index < paths.length; index += 300) {
  const archive = execFileSync('git', ['archive', base, '--', ...paths.slice(index, index + 300)], { cwd: root, maxBuffer: 64 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', scratch], { input: archive });
}
const result = spawnSync(process.execPath, ['scripts/security-inventories.mjs', '--check'], {
  cwd: scratch, encoding: 'utf8', timeout: 180000,
});
process.stdout.write(result.stdout);
process.stdout.write(result.stderr);
assert.equal(result.status, 1);
assert.match(result.stderr, /docs\/security\/inventories\/crypto-inventory\.json is stale: run node scripts\/security-inventories\.mjs --write/);
console.log(`INHERITED: identical crypto-inventory stale failure reproduced on launch base ${base}; no inventory file changed`);
console.log(`Base source-only inventory archive: ${scratch}`);

#!/usr/bin/env node
/** Source-bound local census; never prints a stored value or claims release approval. */
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const scan = JSON.parse(readFileSync('scripts/p35-browser-storage-migration-scan.json', 'utf8'));
assert.deepEqual(scan.errors, []);
const groups = {};
for (const finding of scan.results) {
  assert.equal(finding.check_id.split('.').at(-1), 'p35-browser-storage-sink-measurement');
  (groups[finding.path] ??= []).push({ line: finding.start.line, column: finding.start.col });
}
const support = 'apps/portal/src/components/platform/SupportElevationBanner.helpers.ts';
const generated = 'apps/portal/src/integrations/supabase/client.ts';
assert.deepEqual(Object.keys(groups).sort(), [support, generated].sort());
assert.equal(groups[support].length, 10);
assert.equal(groups[generated].length, 5);
const source = readFileSync(support, 'utf8');
assert.ok(source.includes('token: "impersonation_token"'));
assert.ok(source.includes('sessionStorage.setItem(SUPPORT_ELEVATION_KEYS.token, data.token)'));
assert.match(
  readFileSync('apps/portal/src/components/platform/SupportElevationBanner.tsx', 'utf8'),
  /token: string;/
);
const config = readFileSync('.claude/semgrep/brightpath-invariants.yml', 'utf8');
assert.ok(!config.includes('p35-browser-storage-sink-measurement'));
const protectedPaths = [
  '.claude/semgrep/brightpath-invariants.yml',
  '.semgrep-baseline',
  'scripts/semgrep-invariants-baseline.json',
  'scripts/semgrep-errors-baseline.json',
  'scripts/session-custody-store-scan.mjs',
  support,
  generated,
];
const diff = spawnSync('git', ['diff', '--exit-code', 'HEAD', '--', ...protectedPaths], {
  encoding: 'utf8',
});
assert.equal(diff.status, 0, diff.stdout + diff.stderr);
const old = JSON.parse(
  readFileSync('scripts/p35-browser-storage-measurement-summary.json', 'utf8')
);
const migrated = Object.keys(old.groups).filter(
  (p) => p !== 'apps/portal/src/lib/auth/durable-auth-storage.ts' && !(p in groups)
);
const scanned = new Set(scan.paths.scanned);
for (const file of migrated) assert.ok(scanned.has(file), `Migrated file was not scanned: ${file}`);
const hash = (file) => `sha256:${createHash('sha256').update(readFileSync(file)).digest('hex')}`;
const inputs = [
  ...new Set([
    ...migrated,
    ...protectedPaths,
    'apps/portal/src/components/CookieConsentBanner.tsx',
    'apps/portal/src/lib/auth/durable-auth-storage.ts',
    'apps/portal/src/lib/auth/browser-store-keys.ts',
    'apps/portal/src/lib/auth/browser-store-purge.ts',
    'apps/portal/src/lib/auth/browser-store-database-purge.ts',
    'apps/portal/src/tests/lib/auth/browser-store-migration.test.ts',
    'apps/portal/src/tests/lib/auth/browser-store-preservation.test.ts',
    'scripts/p35-browser-storage-measurement.yml',
    'scripts/session-custody-store-scan.test.mjs',
    'scripts/p35-browser-store-probes.mjs',
    'scripts/p35-browser-store-mutation.mjs',
  ]),
];
const summary = {
  semgrep_version: scan.version,
  source_sha256: Object.fromEntries(inputs.map((file) => [file, hash(file)])),
  raw_report_sha256: hash('scripts/p35-browser-storage-migration-scan.json'),
  migrated_files: migrated,
  residual_groups: groups,
  findings: scan.results.length,
  scanned_files: scan.paths.scanned.length,
  scan_errors: scan.errors,
  sink_rule_enabled: false,
  protected_inputs_unchanged: protectedPaths,
  support_finding: {
    key: 'impersonation_token',
    value_shape: 'SupportElevationStartResponse.token: string (data.token)',
    disposition: 'left untouched and flagged; not an approved key',
  },
};
if (process.argv.includes('--write'))
  writeFileSync(
    'scripts/p35-browser-storage-migration-summary.json',
    JSON.stringify(summary, null, 2) + '\n'
  );
console.log(
  `P35_MIGRATION_CENSUS migrated_files=${migrated.length} residual_files=${Object.keys(groups).length} residual_references=${scan.results.length} scanned=${scan.paths.scanned.length} scan_errors=${scan.errors.length} sink_enabled=false`
);
for (const [file, refs] of Object.entries(groups))
  console.log(`P35_REMAINS path=${file} references=${refs.length}`);
console.log(
  'P35_SUPPORT_FINDING key=impersonation_token value_shape=SupportElevationStartResponse.token:string source=data.token disposition=left_flagged'
);
console.log(
  `P35_PROTECTED_INPUTS unchanged=true paths=${protectedPaths.length} exit=${diff.status}`
);
console.log('P35_REPORT exit=0 status=partial rule_activation_blocked_by_residuals=true');
console.log(`P35_SOURCE_BINDING sources=${inputs.length} migrated_scan_membership=exact`);

#!/usr/bin/env node
// SEC-039 / ADR-005 AC-011: source-bound census; does not activate any product route.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const run = (command, args) => {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    timeout: 240_000,
    maxBuffer: 20 * 1024 * 1024,
  });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
};
const configPath = '.claude/semgrep/brightpath-invariants.yml';
const candidatePath = 'scripts/p35-browser-storage-measurement.yml';
const config = readFileSync(configPath, 'utf8');
const candidate = readFileSync(candidatePath, 'utf8');
assert.ok(config.includes('  - id: p35-browser-storage-sink-measurement'));
assert.ok(config.includes("- 'apps/portal/src/integrations/supabase/client.ts'"));
assert.ok(config.endsWith(candidate.slice(candidate.indexOf('    pattern-either:'))));
const protectedPaths = [
  'apps/portal/src/integrations/supabase/client.ts',
  '.semgrep-baseline',
  'scripts/semgrep-invariants-baseline.json',
  'scripts/semgrep-errors-baseline.json',
];
run('git', ['diff', '--exit-code', 'HEAD', '--', ...protectedPaths]);
const scalar = readFileSync('.semgrep-baseline', 'utf8')
  .split('\n')
  .filter((line) => line.trim() && !line.startsWith('#'));
assert.deepEqual(scalar, ['0']);
assert.equal(JSON.parse(readFileSync(protectedPaths[2], 'utf8')).total, 0);
assert.equal(JSON.parse(readFileSync(protectedPaths[3], 'utf8')).total, 0);
const report = JSON.parse(
  run('semgrep', [
    'scan',
    '--disable-version-check',
    '--no-git-ignore',
    '--config',
    candidatePath,
    'apps/portal/src',
    '--exclude',
    'apps/portal/src/integrations/supabase/types.ts',
    '--exclude',
    'apps/portal/src/types/database.types.ts',
    '--jobs=3',
    '--timeout=30',
    '--metrics=off',
    '--quiet',
    '--json',
  ])
);
assert.deepEqual(report.errors, []);
assert.ok(report.paths.scanned.length >= 2000, 'Incomplete portal census');
assert.equal(report.results.length, 5);
assert.ok(report.results.every((item) => item.path === protectedPaths[0]));
const sources = [
  configPath,
  candidatePath,
  ...protectedPaths,
  'apps/portal/src/components/platform/SupportElevationBanner.helpers.ts',
  'apps/portal/src/components/platform/ImpersonateUserDialog.tsx',
  'apps/portal/src/lib/auth/impersonation.ts',
  'apps/portal/src/lib/auth/browser-store-keys.ts',
];
const summary = {
  requirement: 'SEC-039 / AUTH-WEB-AC-011',
  semgrep_version: report.version,
  sink_rule_enabled: true,
  raw_references: report.results.length,
  excepted_references: report.results.length,
  outside_exception: 0,
  baseline: 0,
  scan_errors: report.errors.length,
  scanned_files: report.paths.scanned.length,
  generated_exception: protectedPaths[0],
  protected_inputs_unchanged: true,
  source_sha256: Object.fromEntries(
    sources.map((file) => [
      file,
      `sha256:${createHash('sha256').update(readFileSync(file)).digest('hex')}`,
    ])
  ),
};
if (process.argv.includes('--write'))
  writeFileSync(
    'docs/audit/SEC039_BROWSER_CUSTODY_MEASUREMENT_20261208.json',
    JSON.stringify(summary, null, 2) + '\n'
  );
console.log(
  `SEC039_CUSTODY_COUNT raw_references=${summary.raw_references} excepted=${summary.excepted_references} outside_exception=${summary.outside_exception} baseline=${summary.baseline} scan_errors=${summary.scan_errors} sink_enabled=${summary.sink_rule_enabled}`
);
console.log('SEC039_GENERATED_AND_BASELINES unchanged=true exit=0');

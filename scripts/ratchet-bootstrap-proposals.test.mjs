import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

function snapshot(path) {
  const stat = statSync(path, { bigint: true });
  return {
    bytes: readFileSync(path),
    mode: stat.mode,
    mtimeNs: stat.mtimeNs,
  };
}

function assertUnchanged(path, before) {
  const after = snapshot(path);
  assert.deepEqual(after.bytes, before.bytes, `${path} bytes changed`);
  assert.equal(after.mode, before.mode, `${path} mode changed`);
  assert.equal(after.mtimeNs, before.mtimeNs, `${path} mtime changed`);
}

function runReadOnlyProposal(command, args, baselinePath) {
  const before = snapshot(baselinePath);
  const output = execFileSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120_000,
  });
  assertUnchanged(baselinePath, before);
  return output;
}

test('browser baseline proposal prints JSON without writing the reviewed baseline', () => {
  const output = runReadOnlyProposal(
    process.execPath,
    ['scripts/check-browser-supabase-resolved-errors.mjs', '--print-baseline'],
    'scripts/.browser-supabase-resolved-errors-baseline',
  );
  assert.equal(JSON.parse(output).schema_version, 1);
});

test('async-wait baseline proposal is read-only', () => {
  const output = runReadOnlyProposal(
    process.execPath,
    ['scripts/check-flutter-async-test-waits.mjs', '--print-baseline'],
    'scripts/.async-test-waits-baseline.json',
  );
  assert.match(output, /"invariant":\s*"INV-VERIFY-029"/);
});

test('capped-result baseline proposal is read-only', () => {
  const output = runReadOnlyProposal(
    process.execPath,
    ['scripts/scan-capped-result-completeness.mjs', '--print-baseline'],
    'scripts/.capped-result-completeness-baseline.json',
  );
  assert.match(output, /"invariant":\s*"INV-TRUTH-004"/);
});

test('web MUI HEAD snapshot is read-only', () => {
  const output = runReadOnlyProposal(
    process.execPath,
    ['scripts/check-web-mui-only.mjs', '--snapshot-head'],
    'scripts/.web-tailwind-baseline.json',
  );
  assert.equal(JSON.parse(output).invariant, 'INV-STRUCT-008');
});

test('Semgrep error proposal cannot write the supplied reviewed baseline', () => {
  const root = mkdtempSync(join(tmpdir(), 'brightpath-ratchet-proposal-'));
  const report = join(root, 'report.json');
  const baseline = join(root, 'reviewed-baseline.json');
  try {
    writeFileSync(report, '{"errors":[]}\n');
    writeFileSync(baseline, 'reviewed sentinel bytes\n');
    const output = runReadOnlyProposal(
      'python3',
      ['scripts/check-semgrep-errors.py', report, baseline, '--propose'],
      baseline,
    );
    assert.equal(JSON.parse(output).total, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

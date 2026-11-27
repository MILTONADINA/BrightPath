#!/usr/bin/env node
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  findActionablePortalBuildDiagnostics,
  runPortalProductionBuild,
} from './portal-production-build.mjs';

function sink() {
  let value = '';
  return {
    stream: { write: (chunk) => { value += chunk.toString(); } },
    value: () => value,
  };
}

async function runChild(source) {
  const stdout = sink();
  const stderr = sink();
  const result = await runPortalProductionBuild({
    command: process.execPath,
    commandArgs: ['-e', source],
    stdout: stdout.stream,
    stderr: stderr.stream,
  });
  return { ...result, stdout: stdout.value(), stderr: stderr.value() };
}

test('a Rollup namespace-member missing export is actionable', () => {
  const findings = findActionablePortalBuildDiagnostics(
    'src/hooks/usePayments.ts (36:26): "fetchInstallments" is not exported by "src/lib/api/financial/index.ts", imported by "src/hooks/usePayments.ts".\n',
  );
  assert.deepEqual(findings.map((finding) => finding.code), ['MISSING_EXPORT']);
});

test('Rollup and Vite unresolved-import diagnostics are actionable', () => {
  const findings = findActionablePortalBuildDiagnostics([
    '[vite]: Rollup failed to resolve import "ghost-package" from "src/main.tsx".',
    '"missing-package" is imported by "src/feature.ts", but could not be resolved – treating it as an external dependency.',
  ].join('\n'));
  assert.deepEqual(
    findings.map((finding) => finding.code),
    ['UNRESOLVED_IMPORT', 'UNRESOLVED_IMPORT'],
  );
});

test('chunking and dynamic-import advisories remain non-fatal', () => {
  const findings = findActionablePortalBuildDiagnostics([
    'Some chunks are larger than 3000 kB after minification.',
    'src/a.ts is dynamically imported by src/b.ts but also statically imported by src/c.ts.',
    'Use build.rollupOptions.output.manualChunks to improve chunking.',
  ].join('\n'));
  assert.deepEqual(findings, []);
});

test('an exit-zero child with a missing export fails the wrapper', async () => {
  const result = await runChild(
    'console.error(`"fetchInstallments" is not exported by "financial/index.ts"`)',
  );
  assert.equal(result.status, 1);
  assert.deepEqual(result.diagnostics.map((finding) => finding.code), ['MISSING_EXPORT']);
  assert.match(result.stderr, /fatal module-linkage warning/);
});

test('an exit-zero child with an unresolved import fails the wrapper', async () => {
  const result = await runChild(
    'console.warn(`[vite]: Rollup failed to resolve import "ghost" from "src/main.tsx".`)',
  );
  assert.equal(result.status, 1);
  assert.deepEqual(result.diagnostics.map((finding) => finding.code), ['UNRESOLVED_IMPORT']);
});

test('an advisory-only successful child remains successful', async () => {
  const result = await runChild(
    'console.warn(`Some chunks are larger than 3000 kB after minification.`)',
  );
  assert.equal(result.status, 0);
  assert.deepEqual(result.diagnostics, []);
});

test('a child build failure propagates even without a recognized warning', async () => {
  const result = await runChild('console.error(`compiler crashed`); process.exit(7)');
  assert.equal(result.status, 7);
  assert.deepEqual(result.diagnostics, []);
});

test('every package production build path consumes the wrapper and typecheck consumes the ratchet', () => {
  const manifest = JSON.parse(readFileSync('apps/portal/package.json', 'utf8'));
  const wrapper = 'node ../../scripts/portal-production-build.mjs';
  assert.equal(manifest.scripts.build, wrapper);
  assert.match(manifest.scripts['build:dev'], new RegExp(`^${wrapper.replaceAll('.', '\\.')}`));
  assert.match(manifest.scripts['build:analyze'], new RegExp(`^${wrapper.replaceAll('.', '\\.')}`));
  assert.match(manifest.scripts['test:e2e:offline'], new RegExp(wrapper.replaceAll('.', '\\.')));
  assert.equal(
    manifest.scripts.typecheck,
    'bash ../../scripts/portal-typecheck-ratchet.sh',
  );
});

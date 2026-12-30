// Spec clause: INV-SEC-111 (no export cell can start a spreadsheet formula).
import { mkdtempSync } from './test-temp-root.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { check, producerSignals, readExceptions, REPO_ROOT } from './check-export-formula-guard.mjs';

const GUARD = `export function neutralizeSpreadsheetValue<T>(v: T): T | string {
  return typeof v === 'string' && /^[=+\\-@\\t\\r]/.test(v) ? \`'\${v}\` : v;
}
`;
const POLICY = `export function neutralizeExportCell(v: unknown): string { return String(v); }
export function declareExportCompleteness(): number { return 1; }
`;
// A hostile producer: builds a CSV download from row data with no guard anywhere.
const HOSTILE = `export function exportRows(rows: string[][]): void {
  const csv = rows.map((r) => r.join(',')).join('\\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  save(blob, \`report-\${Date.now()}.csv\`);
}
`;
const GUARDED = `import { neutralizeSpreadsheetValue } from '@/lib/spreadsheet-safe';
${HOSTILE.replace("r.join(',')", "r.map(neutralizeSpreadsheetValue).join(',')")}`;

function fixture(files, exceptions) {
  const root = mkdtempSync(join(tmpdir(), 'export-guard-'));
  const all = {
    'apps/portal/src/lib/spreadsheet-safe.ts': GUARD,
    'backend/src/export/spreadsheet-injection.util.ts': GUARD,
    'backend/src/common/graph-provider-data-exchange-policy-helper.ts': POLICY,
    ...files,
  };
  for (const [rel, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, rel)), { recursive: true });
    writeFileSync(join(root, rel), text);
  }
  if (exceptions) {
    mkdirSync(join(root, 'scripts'), { recursive: true });
    writeFileSync(join(root, 'scripts/export-formula-guard-exceptions.json'), JSON.stringify({ entries: exceptions }));
  }
  return root;
}

function errorsOf(files, exceptions, opts = {}) {
  const root = fixture(files, exceptions);
  try {
    // Fixtures hold only the roots a case needs; the per-root floor has its own cases below.
    return check(root, { minFilesPerRoot: 0, ...opts }).errors;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test('a CSV-building file without the guard is refused', () => {
  const errors = errorsOf({ 'apps/portal/src/components/Hostile.tsx': HOSTILE });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /unguarded spreadsheet\/CSV producer .*apps\/portal\/src\/components\/Hostile\.tsx/);
});

test('the same file importing the guard passes', () => {
  assert.deepEqual(errorsOf({ 'apps/portal/src/components/Guarded.tsx': GUARDED }), []);
});

test('a file importing a module that imports the guard passes (one hop)', () => {
  const builder = `import { neutralizeSpreadsheetValue } from '../spreadsheet-safe';
export const cell = (v: string) => String(neutralizeSpreadsheetValue(v));
`;
  const view = `import { cell } from '@/lib/csv/build';
export function run(v: string) { download(new Blob([cell(v)], { type: 'text/csv' }), 'x.csv'); }
`;
  assert.deepEqual(errorsOf({ 'apps/portal/src/lib/csv/build.ts': builder, 'apps/portal/src/pages/View.tsx': view }), []);
});

test('two hops do not count, and importing a non-guard symbol of a guard module does not count', () => {
  const builder = `import { neutralizeSpreadsheetValue } from '../spreadsheet-safe';
export const cell = (v: string) => String(neutralizeSpreadsheetValue(v));
`;
  const middle = `export { cell } from './build';\n`;
  const view = `import { cell } from '@/lib/csv/middle';
export function run(v: string) { download(new Blob([cell(v)], { type: 'text/csv' }), 'x.csv'); }
`;
  const backend = `import { declareExportCompleteness } from '../common/graph-provider-data-exchange-policy-helper';
export function render(a: string, b: string, c: string): string { declareExportCompleteness(); return \`\${a},\${b},\${c}\`; }
`;
  const errors = errorsOf({
    'apps/portal/src/lib/csv/build.ts': builder,
    'apps/portal/src/lib/csv/middle.ts': middle,
    'apps/portal/src/pages/View.tsx': view,
    'backend/src/export/render.helper.ts': backend,
  });
  assert.equal(errors.length, 2);
  assert.ok(errors.some((e) => e.includes('apps/portal/src/pages/View.tsx')));
  assert.ok(errors.some((e) => e.includes('backend/src/export/render.helper.ts')));
});

test('an exception with no reason is refused', () => {
  const errors = errorsOf({ 'apps/portal/src/components/Hostile.tsx': HOSTILE }, [
    { path: 'apps/portal/src/components/Hostile.tsx', reason: '' },
  ]);
  assert.deepEqual(errors, ['exception entry without a reason: apps/portal/src/components/Hostile.tsx']);
});

test('an exception with a reason admits the producer', () => {
  const errors = errorsOf({ 'apps/portal/src/components/Hostile.tsx': HOSTILE }, [
    { path: 'apps/portal/src/components/Hostile.tsx', reason: 'byte pass-through of a guarded server artifact' },
  ]);
  assert.deepEqual(errors, []);
});

test('a stale exception (file now guarded) is refused, so the list can only shrink', () => {
  const errors = errorsOf({ 'apps/portal/src/components/Guarded.tsx': GUARDED }, [
    { path: 'apps/portal/src/components/Guarded.tsx', reason: 'was unguarded before the fix landed' },
  ]);
  assert.deepEqual(errors, ['stale exception (not an unguarded producer; remove it): apps/portal/src/components/Guarded.tsx']);
});

test('an exception list above the ceiling is refused', () => {
  const entries = [
    { path: 'a.ts', reason: 'first reason, long enough' },
    { path: 'b.ts', reason: 'second reason, long enough' },
  ];
  assert.deepEqual(readExceptions(JSON.stringify({ entries }), 1).errors, [
    'exception list has 2 entries; the shrink-only ceiling is 1',
  ]);
  assert.deepEqual(readExceptions(JSON.stringify({ entries }), 2).errors, []);
});

test('signals: comments, repository paths and upload accept-lists are not producers', () => {
  assert.deepEqual(producerSignals(`// downloads report.csv as text/csv\nconst p = 'docs/product/REGISTER.csv';\nconst accept = ".csv,.xlsx";\nif (name.endsWith('.xlsx')) {}\n`), []);
});

test('signals: ExcelJS, a comma-only template row and a Dart CSV converter are writers', () => {
  assert.deepEqual(producerSignals(`const wb = new ExcelJS.Workbook(); ws.addRow(r);`), ['writer']);
  assert.deepEqual(producerSignals('const row = `${a},${b},${c}`;'), ['writer']);
  assert.deepEqual(producerSignals(`final csv = const ListToCsvConverter().convert(rows);`, { dart: true }), ['writer']);
  assert.deepEqual(producerSignals(`res.setHeader('Content-Type', 'text/csv'); res.setHeader('Content-Disposition', 'attachment; filename="a.csv"');`), ['content-type', 'filename']);
});

test('signals: a hand-rolled comma/newline writer is a writer without any content type or file name', () => {
  assert.deepEqual(producerSignals(`const csv = rows.map((r) => r.join(',')).join('\\n');`), ['writer']);
  assert.deepEqual(producerSignals(`const csv = rows\n  .map((r) => r.join(","))\n  .join("\\r\\n");`), ['writer']);
  assert.deepEqual(producerSignals(`const a = r.join(','); const b = s.join('\\r\\n');`), ['writer']);
  // A comma list beside unrelated newline text (metrics, markdown) is not a CSV writer.
  assert.deepEqual(producerSignals(`const labels = ls.join(',');\nreturn lines.join('\\n');`), []);
  const errors = errorsOf({ 'apps/portal/src/lib/build-report-csv.ts': `export const toCsv = (rows: string[][]) => rows.map((r) => r.join(',')).join('\\n');\n` });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /unguarded .*\(writer\): apps\/portal\/src\/lib\/build-report-csv\.ts/);
});

test('a Dart producer is refused while no Dart guard module exists', () => {
  const errors = errorsOf({ 'apps/flutter/lib/export/attendance_csv.dart': `import 'package:csv/csv.dart';\nString toCsv(List<List<String>> rows) => const ListToCsvConverter().convert(rows);\n` });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /apps\/flutter\/lib\/export\/attendance_csv\.dart/);
});

test('a scanned root with no source files fails even when its siblings are healthy (INV-VERIFY-002)', () => {
  const errors = errorsOf({}, undefined, { minFilesPerRoot: 1 });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /scanned only 0 source files under apps\/flutter\/lib \(floor 1\)/);
});

test('every root meeting its own floor adds no floor error', () => {
  const errors = errorsOf({ 'apps/flutter/lib/main.dart': 'void main() {}\n' }, undefined, { minFilesPerRoot: 1 });
  assert.deepEqual(errors, []);
});

test('the repository itself passes', () => {
  assert.deepEqual(check(REPO_ROOT).errors, []);
});

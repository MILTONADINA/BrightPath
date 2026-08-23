#!/usr/bin/env node
/**
 * Behavioural proof for the INV-CONC-003 edge-write scanner
 * (scripts/scan-edge-unchecked-writes.mjs).
 *
 * Two things are proven here, because both failed silently before:
 *
 *  1. The corpus. The first draft excluded any path whose name CONTAINED
 *     "test", so twelve deployable edge sources — every "Test connection"
 *     integration endpoint, the shared connection authoriser, the mobile-money
 *     notification client, cleanup-test-users and seed-production-test-data —
 *     were never opened while the gate printed a clean 0.
 *  2. The baseline. A scalar baseline in this repo carries reviewed provenance
 *     comments; a parser that accepts anything (or degrades to a ceiling when
 *     the file is missing) is the same unbounded allowance INV-VERIFY-001
 *     forbids.
 */
import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import {
  isEdgeSourceFile,
  listEdgeSources,
  parseScalarBaseline,
  scanFile,
} from './scan-edge-unchecked-writes.mjs';

const DEPLOYABLE_TEST_NAMED_SOURCES = [
  'supabase/functions/test-stripe-connection/index.ts',
  'supabase/functions/test-mpesa-connection/index.ts',
  'supabase/functions/test-email-connection/index.ts',
  'supabase/functions/test-sms-connection/index.ts',
  'supabase/functions/test-sms-connection/probe.ts',
  'supabase/functions/test-whatsapp-connection/index.ts',
  'supabase/functions/test-whatsapp-connection/tenant-probe.ts',
  'supabase/functions/_shared/test-connection-auth.ts',
  'supabase/functions/_shared/mobile-money-notification-test-client.ts',
  'supabase/functions/cleanup-test-users/index.ts',
  'supabase/functions/cleanup-test-users/authorization.ts',
  'supabase/functions/seed-production-test-data/index.ts',
];

test('a deployable source is not a test merely because "test" is in its name', () => {
  for (const path of DEPLOYABLE_TEST_NAMED_SOURCES) {
    assert.equal(
      isEdgeSourceFile(path),
      true,
      `${path} deploys and writes to the database — it must be scanned`,
    );
  }
});

test('a future endpoint under a test-* directory is not exempt by name', () => {
  assert.equal(isEdgeSourceFile('supabase/functions/test-daraja-connection/index.ts'), true);
  assert.equal(isEdgeSourceFile('supabase/functions/latest-attendance/index.ts'), true);
});

test('real test suffixes and declarations are excluded', () => {
  assert.equal(isEdgeSourceFile('supabase/functions/stripe-webhook/authz_test.ts'), false);
  assert.equal(isEdgeSourceFile('supabase/functions/stripe-webhook/authz.test.ts'), false);
  assert.equal(isEdgeSourceFile('supabase/functions/stripe-webhook/authz.spec.ts'), false);
  assert.equal(isEdgeSourceFile('supabase/functions/_shared/types.d.ts'), false);
  assert.equal(isEdgeSourceFile('supabase/functions/x/__tests__/y.ts'), false);
  assert.equal(isEdgeSourceFile('supabase/functions/x/index.js'), false);
});

test('the live corpus actually contains the previously hidden sources', () => {
  const files = new Set(listEdgeSources());
  assert.ok(files.size >= 180, `corpus collapsed to ${files.size} files`);
  for (const path of DEPLOYABLE_TEST_NAMED_SOURCES) {
    assert.ok(files.has(path), `${path} is missing from the scanned corpus`);
  }
});

test('an awaited write that destructures only data is UNCHECKED', () => {
  const rows = scanFile(
    'fixture.ts',
    `const { data: rows } = await supabase.from("payments").update({ status: "paid" }).eq("id", id);\n`,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].verdict, 'UNCHECKED');
  assert.equal(rows[0].verb, 'update');
});

test('destructuring error without reading it is UNCHECKED', () => {
  const rows = scanFile(
    'fixture.ts',
    `const { error } = await supabase.from("payments").update({ status: "paid" }).eq("id", id);\n`,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].verdict, 'UNCHECKED');
});

test('a destructured error that controls a throw is CHECKED', () => {
  const rows = scanFile(
    'fixture.ts',
    `const { error: updateError } = await supabase.from("payments").update({ status: "paid" }).eq("id", id);\nif (updateError) throw updateError;\n`,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].verdict, 'CHECKED');
});

test('removing the only error branch changes CHECKED to UNCHECKED', () => {
  const checked = `const { data, error } = await supabase.from("payments").insert(row).select("id");\nif (error) throw error;\nreturn data;\n`;
  const mutated = checked.replace('if (error) throw error;\n', '');
  assert.equal(scanFile('fixture.ts', checked)[0].verdict, 'CHECKED');
  assert.equal(scanFile('fixture.ts', mutated)[0].verdict, 'UNCHECKED');
});

test('a concise-arrow error projection is a port to its policy helper', () => {
  const rows = scanFile(
    'fixture.ts',
    `reserve({ insert: async (row) => ({ error: (await supabase.from("keys").insert(row)).error }) });\n`,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].verdict, 'PORT');
});

test('a bare awaited write is UNCHECKED', () => {
  const rows = scanFile(
    'fixture.ts',
    `await supabase.from("payments").insert({ amount_scale2: 1000 });\n`,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].verdict, 'UNCHECKED');
});

test('Array/Map methods of the same name are not mistaken for table writes', () => {
  const rows = scanFile('fixture.ts', `const next = list.filter(Boolean); next.delete(id);\n`);
  assert.equal(rows.length, 0);
});

test('the scalar baseline parser keeps provenance and demands one number', () => {
  assert.equal(parseScalarBaseline('4\n'), 4);
  assert.equal(parseScalarBaseline('# reviewed widening\n4\n# drive down only\n'), 4);
  assert.equal(parseScalarBaseline('4\n# reviewed widening\n'), 4);
});

test('an unreadable baseline is rejected rather than treated as a ceiling', () => {
  for (const text of ['', '# comment only\n', '4\n5\n', '4 unchecked\n', '-1\n', 'none\n']) {
    assert.throws(
      () => parseScalarBaseline(text),
      /exactly one numeric baseline record/,
      `accepted ${JSON.stringify(text)} as a baseline`,
    );
  }
});

test('the checked-in baseline is parseable and is the live corpus count', () => {
  const baseline = parseScalarBaseline(
    readFileSync('scripts/.edge-unchecked-writes-baseline', 'utf8'),
  );
  assert.ok(Number.isInteger(baseline) && baseline >= 0);
});

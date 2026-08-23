import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const gates = readFileSync(new URL('./ci-local-gates.sh', import.meta.url), 'utf8');

test('the real generated Dart SDK routing suite is executed with a pass floor', () => {
  assert.match(gates, /SDK_CONTRACT_SUITE=test\/generated_contract_routing_test\.dart/);
  assert.match(gates, /dart test "\$SDK_CONTRACT_SUITE"/);
  assert.match(gates, /"\$SDK_CONTRACT_PASSES" -lt 5/);
});

test('each mutation-stub absence root has its own nonzero corpus floor', () => {
  for (const [label, count, floor] of [
    ['backend/src', 'MUT_BACKEND', '3000'],
    ['apps/portal/src', 'MUT_PORTAL', '4000'],
    ['apps/flutter/lib', 'MUT_FLUTTER', '300'],
    ['supabase/functions', 'MUT_EDGE', '350'],
  ]) {
    assert.match(
      gates,
      new RegExp(
        `require_files "mutation-stub scan \\(${label.replace('/', '\\/')}\\)" "\\$${count}" ${floor} \\|\\| MUT_CORPUS_OK=0`,
      ),
    );
  }
  assert.match(gates, /if \[ "\$MUT_CORPUS_OK" -ne 1 \]; then/);
});

test('the vendored baseline checker exercises its deny path before the live comparison', () => {
  assert.match(
    gates,
    /node scripts\/check-vendored-baseline-freshness\.mjs --selftest && node scripts\/check-vendored-baseline-freshness\.mjs/,
  );
});

test('canonical backend dependency binding remains a required local gate', () => {
  assert.match(
    gates,
    /node_test_floor 'canonical backend dependency binding' scripts\/canonical-backend-verification-deps\.test\.mjs 8/,
  );
  assert.match(gates, /\[ \$\? -ne 0 \] && fail=1/);
});

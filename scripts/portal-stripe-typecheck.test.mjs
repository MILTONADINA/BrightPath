#!/usr/bin/env node
/** Mutation proof for the portal/Stripe static cross-surface type contract. */
import { mkdtempSync } from './test-temp-root.mjs';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORTAL_ROOT = join(REPO_ROOT, 'apps', 'portal');
const CONFIG = 'apps/portal/tsconfig.stripe-webhook.json';
const CONTRACT_FILES = [
  CONFIG,
  'apps/portal/src/tests/webhooks/stripe-webhook.test.ts',
  'supabase/functions/stripe-webhook/tenant-signing-secret.ts',
  'supabase/functions/stripe-webhook/subscription-refund-coverage.ts',
  'supabase/functions/_shared/stripe-amount.ts',
  'supabase/functions/_shared/exact-money.ts',
];

function compile(configPath) {
  const result = spawnSync(
    'pnpm',
    ['exec', 'tsc', '-p', configPath, '--noEmit', '--pretty', 'false'],
    { cwd: PORTAL_ROOT, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
  return {
    status: result.status ?? 1,
    out: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

function isolatedContractCopy() {
  const root = mkdtempSync(join(tmpdir(), 'portal-stripe-typecheck-'));
  for (const relativePath of CONTRACT_FILES) {
    const destination = join(root, relativePath);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(join(REPO_ROOT, relativePath), destination);
  }
  symlinkSync(
    join(PORTAL_ROOT, 'node_modules'),
    join(root, 'apps', 'portal', 'node_modules'),
    'dir',
  );
  return root;
}

test('the checked-in portal/Stripe static contract compiles with zero errors', () => {
  const result = compile(join(REPO_ROOT, CONFIG));
  assert.equal(result.status, 0, result.out);
  assert.doesNotMatch(result.out, /error TS\d+:/);
});

test('renaming a deployed Edge export makes the static contract fail', () => {
  const root = isolatedContractCopy();
  const edgeModule = join(root, 'supabase/functions/_shared/stripe-amount.ts');
  const source = readFileSync(edgeModule, 'utf8');
  const mutated = source.replace(
    'export function stripeAmountToDecimal(',
    'export function stripeAmountToDecimalDrifted(',
  );
  assert.notEqual(mutated, source, 'mutation target disappeared');
  writeFileSync(edgeModule, mutated);

  const result = compile(join(root, CONFIG));
  assert.notEqual(result.status, 0, `renamed Edge export compiled:\n${result.out}`);
  assert.match(result.out, /error TS(2305|2552):/);
  assert.match(result.out, /stripeAmountToDecimal/);
});

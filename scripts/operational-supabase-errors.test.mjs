#!/usr/bin/env node
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const dashboard = readFileSync('scripts/setup_admin_dashboard.mjs', 'utf8');
const seed = readFileSync('scripts/create-test-users.ts', 'utf8');
test('admin dashboard Supabase errors remain observable', () => {
  for (const marker of [
    'if (profileError) throw profileError;',
    'if (rpcError) throw rpcError;',
    'if (onboardingError) throw onboardingError;',
  ]) {
    assert.ok(dashboard.includes(marker), `dashboard misses ${marker}`);
  }
});

test('seed cleanup and grade writes fail closed', () => {
  for (const marker of [
    'if (timetableCleanupError) throw timetableCleanupError;',
    'if (classSubjectsCleanupError) throw classSubjectsCleanupError;',
    'if (gradesCleanupError) throw gradesCleanupError;',
    'if (subjectsCleanupError) throw subjectsCleanupError;',
    'if (onboardingCleanupError) throw onboardingCleanupError;',
    'if (gradeError) throw gradeError;',
  ]) {
    assert.ok(seed.includes(marker), `seed script misses ${marker}`);
  }
});

test('seed script has no discarded Supabase write result', () => {
  assert.doesNotMatch(
    seed,
    /^\s*await supabase\.from\([^\n]+\)\.(?:delete|upsert|insert|update)\(/m,
  );
});

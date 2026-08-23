#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const dashboard = readFileSync('scripts/setup_admin_dashboard.mjs', 'utf8');
const seed = readFileSync('scripts/create-test-users.ts', 'utf8');
const failures = [];

for (const marker of [
  'if (profileError) throw profileError;',
  'if (rpcError) throw rpcError;',
  'if (onboardingError) throw onboardingError;',
]) {
  if (!dashboard.includes(marker)) failures.push(`dashboard misses ${marker}`);
}

for (const marker of [
  'if (timetableCleanupError) throw timetableCleanupError;',
  'if (classSubjectsCleanupError) throw classSubjectsCleanupError;',
  'if (gradesCleanupError) throw gradesCleanupError;',
  'if (subjectsCleanupError) throw subjectsCleanupError;',
  'if (onboardingCleanupError) throw onboardingCleanupError;',
  'if (gradeError) throw gradeError;',
]) {
  if (!seed.includes(marker)) failures.push(`seed script misses ${marker}`);
}

if (/^\s*await supabase\.from\([^\n]+\)\.(?:delete|upsert|insert|update)\(/m.test(seed)) {
  failures.push('seed script still contains a discarded Supabase write result');
}

if (failures.length) {
  console.error(`FAIL: ${failures.join('\nFAIL: ')}`);
  process.exit(1);
}
console.log('PASS: operational Supabase reads/writes fail closed before success banners');

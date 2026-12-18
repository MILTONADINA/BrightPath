#!/usr/bin/env node
// Compares the live Supabase advisor output against a frozen baseline
// captured in `supabase/advisor-baseline.json`. Fails (exit 1) if there
// are any ERROR-level findings or if the WARN count grows beyond the
// baseline. Use `--update` only to seal strict downward progress.
//
// Usage:
// Owner only (never an agent; no dry-run mode):
//   BP_ALLOW_HOSTED_ADVISOR=owner node scripts/check-supabase-advisor.mjs
//   BP_ALLOW_HOSTED_ADVISOR=owner node scripts/check-supabase-advisor.mjs --update
//
// Requires `supabase` CLI on PATH and a linked project.

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  compareCounterDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

if (process.env.BP_ALLOW_HOSTED_ADVISOR !== 'owner') {
  console.error('REFUSED: this check reaches the hosted project and is an owner-run step; requires BP_ALLOW_HOSTED_ADVISOR=owner.');
  process.exit(2);
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(__dirname, '..');
const baselinePath = resolve(repoRoot, 'supabase/advisor-baseline.json');
const update = process.argv.includes('--update');

function runAdvisor() {
  const stdout = execSync('supabase db advisors --linked --output json', {
    cwd: resolve(repoRoot, 'supabase'),
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 32 * 1024 * 1024,
  });
  // The CLI sometimes prefixes output with "Initialising login role..."
  // banners on stderr (already redirected). Strip any non-JSON noise.
  const start = stdout.indexOf('[');
  if (start < 0) {
    throw new Error('supabase db advisors did not return JSON');
  }
  return JSON.parse(stdout.slice(start));
}

function summarize(findings) {
  const counts = { ERROR: 0, WARN: 0, INFO: 0 };
  for (const f of findings) {
    counts[f.level] = (counts[f.level] ?? 0) + 1;
  }
  return counts;
}

const findings = runAdvisor();
const counts = summarize(findings);
console.log(`Live advisor: ERROR=${counts.ERROR} WARN=${counts.WARN} INFO=${counts.INFO ?? 0}`);

if (update) {
  if (counts.ERROR > 0) {
    console.error(`FAIL: ${counts.ERROR} ERROR-level finding(s); none may be ratcheted.`);
    process.exit(1);
  }
  try {
    const transition = updateShrinkOnlyRatchet({
      baselinePath,
      current: { ERROR: counts.ERROR, WARN: counts.WARN },
      parseBaseline: (text) => {
        const value = JSON.parse(text);
        if (!value?.counts) throw new Error('missing counts object');
        return { ERROR: value.counts.ERROR, WARN: value.counts.WARN };
      },
      compare: (current, baseline) =>
        compareCounterDebt(current, baseline, ['ERROR', 'WARN']),
      serialize: () =>
        `${JSON.stringify({ updated_at: new Date().toISOString().slice(0, 10), counts }, null, 2)}\n`,
      label: 'Supabase advisor baseline',
    });
    console.log(`Baseline ${transition.changed ? 'tightened' : 'unchanged'} -> ${baselinePath}`);
  } catch (error) {
    console.error(`FAIL: ${error.message}`);
    process.exit(1);
  }
  process.exit(0);
}

if (!existsSync(baselinePath)) {
  console.error('No baseline file. Run with --update first.');
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
console.log(`Baseline:     ERROR=${baseline.counts.ERROR} WARN=${baseline.counts.WARN}`);

let failed = false;
if (counts.ERROR > 0) {
  console.error(`FAIL: ${counts.ERROR} ERROR-level finding(s); none allowed.`);
  failed = true;
}
if (counts.WARN > baseline.counts.WARN) {
  console.error(
    `FAIL: WARN count increased ${baseline.counts.WARN} -> ${counts.WARN}. ` +
      'Fix the regression; maintenance mode cannot widen reviewed debt.',
  );
  failed = true;
}

if (counts.WARN < baseline.counts.WARN) {
  console.warn(
    `Note: WARN count dropped ${baseline.counts.WARN} -> ${counts.WARN}. ` +
      'Consider running with --update to lock in the progress.',
  );
}

process.exit(failed ? 1 : 0);

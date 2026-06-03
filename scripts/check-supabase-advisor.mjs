#!/usr/bin/env node
// Compares the live Supabase advisor output against a frozen baseline
// captured in `supabase/advisor-baseline.json`. Fails (exit 1) if there
// are any ERROR-level findings or if the WARN count grows beyond the
// baseline. Use `--update` to refresh the baseline after intentional
// progress.
//
// Usage:
//   node scripts/check-supabase-advisor.mjs        # gate
//   node scripts/check-supabase-advisor.mjs --update  # write new baseline
//
// Requires `supabase` CLI on PATH and a linked project.

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  writeFileSync(
    baselinePath,
    JSON.stringify({ updated_at: new Date().toISOString().slice(0, 10), counts }, null, 2),
  );
  console.log(`Wrote baseline -> ${baselinePath}`);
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
      'Either fix the regression or run with --update if the increase is intentional.',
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

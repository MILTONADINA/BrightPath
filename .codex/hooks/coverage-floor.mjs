#!/usr/bin/env node
// Stop-event advisor: warns when backend/coverage/coverage-summary.json is
// BELOW the CI floor (99/99/99/80). The summary only changes when test:cov
// runs, so this catches a silent coverage slide the moment a run produced it —
// instead of at the next full Docker round or in CI. Quiet when at/above floor,
// quiet when no summary exists, never blocks. Warns at most once per summary
// mtime (a Stop event fires every turn; re-warning on the same run is noise).

import { readFileSync, statSync, existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

const FLOORS = { lines: 99, statements: 99, functions: 99, branches: 80 };
const summaryPath = resolve(process.cwd(), 'backend/coverage/coverage-summary.json');
const stamp = resolve(tmpdir(), 'brightpath-coverage-floor-stamp');

try {
  if (!existsSync(summaryPath)) process.exit(0);
  const mtime = String(statSync(summaryPath).mtimeMs);
  // Already warned (or verified fine) for this exact run.
  if (existsSync(stamp) && readFileSync(stamp, 'utf8') === mtime) process.exit(0);

  const total = JSON.parse(readFileSync(summaryPath, 'utf8')).total;
  const breaches = Object.entries(FLOORS)
    .map(([k, floor]) => ({ k, floor, pct: total?.[k]?.pct }))
    .filter(({ pct, floor }) => typeof pct === 'number' && pct < floor);

  writeFileSync(stamp, mtime);
  if (breaches.length === 0) process.exit(0);

  const detail = breaches
    .map(({ k, pct, floor }) => `${k} ${pct}% < ${floor}%`)
    .join(', ');
  console.log(
    JSON.stringify({
      systemMessage: `backend coverage BELOW CI floor: ${detail} — the next CI run fails its gate. Recover before commit (add specs for the uncovered branches).`,
    }),
  );
  process.exit(0);
} catch {
  process.exit(0); // advisor must never block
}

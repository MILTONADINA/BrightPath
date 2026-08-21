#!/usr/bin/env node
/**
 * Meta-gate: every gate in ci-local-gates.sh that walks the source tree must
 * assert it actually scanned something.
 *
 * A `find` or `grep -r` over a missing directory prints an error and returns
 * nothing, and "nothing found" is indistinguishable from "nothing wrong" — so
 * the gate certifies a tree it never read. This has now been fixed THREE times
 * on three different subsets: gates 1/2/4 first, then 3 and the backend
 * assertion-free ratchet, then 5/10/16. Each time the sweep covered the
 * instances that had been reported rather than all of them.
 *
 * So the rule is enforced mechanically instead of by another sweep: parse the
 * gate script, find every block that walks a tree, and fail if it has no floor.
 */
import { readFileSync } from 'node:fs';

const SCRIPT = 'scripts/ci-local-gates.sh';
// `git ls-files` / `git status --porcelain` enumerate the tree through a
// SUBPROCESS, which the original pattern could not see — gate [14a] walked
// 8,926 tracked paths that way and had no floor at all.
const WALKS =
  /\bfind \S|os\.walk\(|readdirSync|glob\.glob|\bgrep -r|git ls-files|"ls-files"|git status --porcelain/;
const FLOORED =
  /require_files|scanned only|MIN_FILES|files_scanned|MIN_BLOCKS|MIN_TARGETS|MIN_COMPILED|scanned <|audited only|len\(candidates\) </;
/** Gates that legitimately do not walk a tree are simply never flagged. */

const lines = readFileSync(SCRIPT, 'utf8').split('\n');
const headers = [];
lines.forEach((line, i) => {
  const m = line.match(/echo "\[(\d+[a-z]?)\]/);
  if (m) headers.push({ index: i, gate: m[1] });
});

if (headers.length < 20) {
  console.error(
    `FAIL: parsed only ${headers.length} gate headers from ${SCRIPT} — the ` +
      `parser broke, and an empty parse must not report success.`,
  );
  process.exit(1);
}

const unfloored = [];
headers.forEach((header, k) => {
  const end = k + 1 < headers.length ? headers[k + 1].index : lines.length;
  const body = lines.slice(header.index, end).join('\n');
  if (WALKS.test(body) && !FLOORED.test(body)) unfloored.push(header.gate);
});

if (unfloored.length > 0) {
  console.error(
    'FAIL: these gates walk the source tree but never assert they scanned it,\n' +
      '      so a missing or renamed directory would report PASS:\n' +
      unfloored.map((g) => `        [${g}]`).join('\n') +
      '\n      Add a require_files floor (or an equivalent count check).',
  );
  process.exit(1);
}

console.log(
  `PASS: all ${headers.length} gates parsed; every tree-walking gate has a ` +
    `non-empty floor`,
);

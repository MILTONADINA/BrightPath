#!/usr/bin/env node
/**
 * A role LEVEL is a ranking. It is not a capability.
 *
 * `getRoleLevel(role) <= MAX_INVITER_LEVEL` answers "may this person INVITE
 * someone" — which is what the level table exists for. Three separate edge
 * functions used it to answer "may this person read a child's grades", and the
 * answer it gives is yes for `bursar` (35), `finance` (35), `exam_officer`
 * (35), `professor` (35), `attachment_coordinator` (34), `industrial_liaison`
 * (33), `games_master` (32), `discipline_master` (32), `platform_admin` (5) and
 * `vendor` (1).
 *
 * It was fixed three times, in three rounds, because each fix covered the
 * instances that had been REPORTED rather than all of them:
 *   get-attendance-report  -> its own attendance mandate
 *   get-class-performance  -> the report-card capability   (round 116)
 *   generate-student-report-> the report-card capability   (round 116)
 *   generate-pdf-report    -> per-branch capabilities      (round 117)
 * That is the same shape as the tree-walking floors, which also took three
 * sweeps before being enforced mechanically. So this is enforced mechanically.
 *
 * THE RULE. Every CALL of a rank predicate must come from a file on the
 * allowlist below, with a stated reason. Adding a new call site is a
 * deliberate act that fails this gate until someone writes down why a ranking
 * is the right question there.
 *
 * Usage:
 *   node scripts/check-role-rank-gates.mjs
 *   node scripts/check-role-rank-gates.mjs --selftest
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ROOTS = ['supabase/functions', 'backend/src', 'apps/portal/src'];

/** Call sites where a RANK is genuinely the right question. */
const ALLOWED = new Map([
  [
    'supabase/functions/generate-pdf-report/report-projection.ts',
    'defines isReportPrivileged/anyRolePrivileged themselves',
  ],
  [
    'supabase/functions/generate-pdf-report/index.ts',
    'coarse floor only — every branch applies its own capability gate (report-authz.ts)',
  ],
  [
    'supabase/functions/_shared/invitation-roles.ts',
    'the level table itself; MAX_INVITER_LEVEL is about INVITATIONS',
  ],
  [
    'backend/src/onboarding/invitation-role-ceiling.ts',
    'an inviter may not grant a role above their own — a ranking question',
  ],
  [
    'backend/src/auth/impersonation.service.ts',
    'an impersonator may not assume a stronger role — a ranking question',
  ],
  [
    'backend/src/auth/app-roles.ts',
    'defines the hierarchy',
  ],
  [
    'backend/src/users/users-roles.service.ts',
    'role assignment ceiling — a ranking question',
  ],
]);

/** A CALL, not a mention: excludes comments and import lines. */
const RANK_CALL =
  /\b(isReportPrivileged|anyRolePrivileged|getRoleLevel)\s*\(/;

function isComment(line) {
  const t = line.trim();
  return t.startsWith('//') || t.startsWith('*') || t.startsWith('/*');
}

function isImport(line) {
  return /^\s*(import|export)\b[^(]*\bfrom\b/.test(line);
}

export function callSitesIn(source) {
  const hits = [];
  source.split('\n').forEach((line, i) => {
    if (isComment(line) || isImport(line)) return;
    if (RANK_CALL.test(line)) hits.push({ line: i + 1, text: line.trim() });
  });
  return hits;
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name === 'dist') continue;
      walk(p, out);
    } else if (/\.tsx?$/.test(e.name)) {
      if (/_test\.ts$|\.spec\.ts$|\.test\.tsx?$/.test(e.name)) continue;
      out.push(p);
    }
  }
  return out;
}

const SELFTEST_CASES = [
  { want: 1, name: 'a live call', src: 'if (!anyRolePrivileged(roles)) return deny();' },
  { want: 1, name: 'a getRoleLevel comparison', src: 'const ok = getRoleLevel(r) <= 35;' },
  { want: 0, name: 'a line comment mentioning it', src: '// anyRolePrivileged(roles) used to gate this' },
  { want: 0, name: 'a jsdoc line mentioning it', src: ' * `getRoleLevel(role) <= MAX_INVITER_LEVEL` is a ranking' },
  { want: 0, name: 'an import of the symbol', src: 'import { isReportPrivileged } from "./report-projection.ts";' },
  { want: 0, name: 'unrelated code', src: 'const x = hasReportCardStaffAccess(roles, org);' },
];

export function selftest() {
  return SELFTEST_CASES.flatMap((c) => {
    const got = callSitesIn(c.src).length;
    return got === c.want ? [] : [`expected ${c.want} call(s), got ${got} — ${c.name}`];
  });
}

function main() {
  const failures = selftest();
  if (failures.length > 0) {
    console.error('FAIL: rank-gate detector selftest failed —');
    failures.forEach((f) => console.error(`  ${f}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log(`PASS: detector selftest — ${SELFTEST_CASES.length} shapes classified correctly`);
    return;
  }

  const files = ROOTS.flatMap((r) => walk(r));
  const MIN_FILES = 3000;
  if (files.length < MIN_FILES) {
    console.error(
      `FAIL: scanned only ${files.length} source files (floor ${MIN_FILES}) — ` +
        'a moved tree must not read as "no rank gates".',
    );
    process.exit(1);
  }

  const undeclared = [];
  for (const file of files) {
    const hits = callSitesIn(readFileSync(file, 'utf8'));
    if (hits.length === 0) continue;
    if (ALLOWED.has(file)) continue;
    hits.forEach((h) => undeclared.push(`${file}:${h.line}: ${h.text.slice(0, 100)}`));
  }

  if (undeclared.length > 0) {
    console.error(
      'FAIL: a role RANK is being used as an authorization gate in a file that has\n' +
        '      not declared why a ranking is the right question:',
    );
    undeclared.forEach((u) => console.error(`  ${u}`));
    console.error(
      '  A level answers "may this person invite/impersonate someone", not "may\n' +
        '  they read this record". Use a capability allowlist (see\n' +
        '  supabase/functions/generate-report-card/report-card-authz.ts), or add the\n' +
        '  file to ALLOWED in this script with a reason.',
    );
    process.exit(1);
  }

  console.log(
    `PASS: ${files.length} source files — every role-rank call site is declared ` +
      `(${ALLOWED.size} allowed, all others use capabilities)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();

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
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

/**
 * INV-VERIFY-002 + INV-VERIFY-013: these floors are PER TREE. One aggregate
 * floor let backend + portal conceal a missing `supabase/functions` tree, so
 * every root must independently prove that its walk returned a real corpus.
 */
const ROOTS = [
  ['supabase/functions', 150],
  ['backend/src', 1_500],
  ['apps/portal/src', 2_000],
];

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

  // ── The END-USER-TIER test ────────────────────────────────────────────────
  // `every(role => ROLE_HIERARCHY[role] >= 80)` asks "is this caller ONLY a
  // parent (80) or student (100)?" — the two levels at or above 80. That is a
  // different question from "is this caller senior enough", and its fail
  // direction is the safe one: getting it wrong RESTRICTS a learner rather than
  // admitting a stranger. An unrecognised role is deliberately NOT learner-only
  // in every one of these, so a new role defaults to the staff path.
  [
    'backend/src/common/guards/parent-child.guard.ts',
    'end-user-tier test (>=80): narrows a parent/student session to its own children',
  ],
  [
    'backend/src/exams/exams-learner-visibility.helper.ts',
    'end-user-tier test (>=80): hides draft exam results from learners',
  ],
  [
    'backend/src/grades/grades-learner-visibility.helper.ts',
    'end-user-tier test (>=80): hides unreleased grades from learners',
  ],
  [
    'backend/src/files/files.service.ts',
    'end-user-tier test (>=80): restricts a learner to files on their own records',
  ],
  [
    'backend/src/finance/payments-scope.util.ts',
    'end-user-tier test (>=80): restricts a learner to their own payments',
  ],
  [
    'backend/src/institution/institution-pre-primary-logs.controller.ts',
    'end-user-tier test (>=80): restricts a learner to their own daily logs',
  ],
  [
    'backend/src/institution/require-student-id.util.ts',
    'end-user-tier test (>=80): forces a learner request to name a student id',
  ],
  [
    'backend/src/institution/services/secondary-university-idor-guard.ts',
    'end-user-tier test (>=80): restricts a learner to their own record',
  ],
  [
    'backend/src/tvet/tvet-attachments.helpers.ts',
    'end-user-tier test (>=80): restricts a learner to their own attachment',
  ],

  // ── Role ASSIGNMENT ceilings (portal mirror of the backend rule) ──────────
  [
    'apps/portal/src/components/admin/edit-user-role-policy.ts',
    'an editor may not grant a role above their own — a ranking question',
  ],
  [
    'apps/portal/src/lib/constants/roles.ts',
    'defines the hierarchy and the assignment ceiling built on it',
  ],
]);

/**
 * The DANGEROUS direction, which no allowlist entry excuses.
 *
 * `rank <= N` reads "senior enough, therefore allow" — the comparison that
 * admitted bursar/finance/exam_officer/professor (35), vendor (1) and
 * platform_admin (5) to a child's academic record in four separate edge
 * functions. `rank >= 80` reads "this is an end user, therefore restrict",
 * whose fail direction is safe. Only the declared invitation/impersonation
 * ceilings may ask the senior-enough question, because granting a role above
 * your own is genuinely what a ranking is for.
 */
const MAY_ASK_SENIORITY = new Set([
  'supabase/functions/_shared/invitation-roles.ts',
  'supabase/functions/generate-pdf-report/report-projection.ts',
  'supabase/functions/generate-pdf-report/index.ts',
  'backend/src/onboarding/invitation-role-ceiling.ts',
  'backend/src/auth/impersonation.service.ts',
  'backend/src/auth/app-roles.ts',
  'backend/src/users/users-roles.service.ts',
  'apps/portal/src/components/admin/edit-user-role-policy.ts',
  'apps/portal/src/lib/constants/roles.ts',
]);

export function seniorityTestsIn(source) {
  // INV-VERIFY-011/013: the old line regex lost `getRoleLevel(role)\n <= 35`.
  // That is fatal inside an allowlisted file because the generic call is then
  // waived. Inspect comparison syntax instead, including the reversed but
  // equivalent `35 >= getRoleLevel(role)` spelling.
  const sourceFile = ts.createSourceFile(
    'role-rank.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const hits = [];
  const rankVariables = new Set();

  function isDirectRank(node) {
    return (
      (ts.isCallExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'getRoleLevel') ||
      (ts.isElementAccessExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'ROLE_HIERARCHY')
    );
  }

  function carriesRankValue(node) {
    if (isDirectRank(node)) return true;
    if (ts.isIdentifier(node)) return rankVariables.has(node.text);
    if (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isNonNullExpression(node)
    ) return carriesRankValue(node.expression);
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken
    ) return carriesRankValue(node.left);
    return false;
  }

  const rankBindings = [];
  function collectRankBindings(node) {
    if (
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.initializer
    ) rankBindings.push({ name: node.name.text, value: node.initializer });
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isIdentifier(node.left)
    ) rankBindings.push({ name: node.left.text, value: node.right });
    ts.forEachChild(node, collectRankBindings);
  }
  collectRankBindings(sourceFile);
  let changed = true;
  while (changed) {
    changed = false;
    for (const binding of rankBindings) {
      if (
        !rankVariables.has(binding.name) &&
        carriesRankValue(binding.value)
      ) {
        rankVariables.add(binding.name);
        changed = true;
      }
    }
  }

  function containsRank(node) {
    let found = false;
    function visit(child) {
      if (isDirectRank(child) || (ts.isIdentifier(child) && rankVariables.has(child.text))) {
        found = true;
        return;
      }
      if (!found) ts.forEachChild(child, visit);
    }
    visit(node);
    return found;
  }

  function visit(node) {
    if (ts.isBinaryExpression(node)) {
      const kind = node.operatorToken.kind;
      const rankOnLeft =
        (kind === ts.SyntaxKind.LessThanToken ||
          kind === ts.SyntaxKind.LessThanEqualsToken) &&
        containsRank(node.left);
      const rankOnRight =
        (kind === ts.SyntaxKind.GreaterThanToken ||
          kind === ts.SyntaxKind.GreaterThanEqualsToken) &&
        containsRank(node.right);
      if (rankOnLeft || rankOnRight) {
        hits.push({
          line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
          text: node.getText(sourceFile).replace(/\s+/g, ' ').trim(),
        });
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
  return hits;
}

/**
 * A CALL or a direct TABLE LOOKUP, not a mention: comments and imports are
 * filtered below.
 *
 * The first version matched only the three helper NAMES. But the rank table
 * itself is exported — `_shared/invitation-roles.ts` ships `ROLE_HIERARCHY`
 * alongside MAX_INVITER_LEVEL, and the portal exports the same shape — so a new
 * gate written `ROLE_HIERARCHY[role] <= MAX_INVITER_LEVEL` was the SAME defect
 * this file commemorates, in a spelling it could not see. That is the exact
 * comparison fixed four separate times (get-attendance-report,
 * get-class-performance, generate-student-report, generate-pdf-report). A gate
 * blind to its own subject's most direct spelling is a green light.
 */
export function callSitesIn(source) {
  // INV-VERIFY-011/013: source syntax, not line formatting, defines a call.
  // This catches `ROLE_HIERARCHY\n[role]` and ignores comments/imports without
  // maintaining a second hand-written lexer beside TypeScript's parser.
  const sourceFile = ts.createSourceFile(
    'rank-call.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const hits = [];
  function visit(node) {
    const namedCall =
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      ['isReportPrivileged', 'anyRolePrivileged', 'getRoleLevel'].includes(
        node.expression.text,
      );
    const tableLookup =
      ts.isElementAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'ROLE_HIERARCHY';
    if (namedCall || tableLookup) {
      hits.push({
        line: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
        text: node.getText(sourceFile).replace(/\s+/g, ' ').trim(),
      });
    }
    ts.forEachChild(node, visit);
  }
  visit(sourceFile);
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

/**
 * Collect only after checking each root's own count. Keeping collection and
 * validation in the same loop prevents a future aggregate check from masking
 * one missing tree (INV-VERIFY-002).
 */
export function collectFlooredRoots(roots, walkRoot = walk) {
  const files = [];
  const floorFailures = [];
  for (const [root, minFiles] of roots) {
    const rootFiles = walkRoot(root);
    if (rootFiles.length < minFiles) {
      floorFailures.push(
        `scanned only ${rootFiles.length} source files under ${root} (floor ${minFiles})`,
      );
    }
    files.push(...rootFiles);
  }
  return { files, floorFailures };
}

const SELFTEST_CASES = [
  { want: 1, name: 'a live call', src: 'if (!anyRolePrivileged(roles)) return deny();' },
  { want: 1, name: 'a getRoleLevel comparison', src: 'const ok = getRoleLevel(r) <= 35;' },
  { want: 0, name: 'a line comment mentioning it', src: '// anyRolePrivileged(roles) used to gate this' },
  { want: 0, name: 'a jsdoc line mentioning it', src: ' * `getRoleLevel(role) <= MAX_INVITER_LEVEL` is a ranking' },
  { want: 0, name: 'an import of the symbol', src: 'import { isReportPrivileged } from "./report-projection.ts";' },
  { want: 0, name: 'unrelated code', src: 'const x = hasReportCardStaffAccess(roles, org);' },
  // The table spelling — the evasion this gate was blind to.
  { want: 1, name: 'a direct rank-table lookup', src: 'const level = ROLE_HIERARCHY[role];' },
  { want: 1, name: 'a rank-table comparison inline', src: 'roles.every((r) => (ROLE_HIERARCHY[r] ?? 0) >= 80)' },
  { want: 0, name: 'a comment mentioning the table', src: '// ROLE_HIERARCHY[role] >= 80 used to gate this' },
  { want: 0, name: 'importing the table', src: "import { ROLE_HIERARCHY } from '@/lib/rbac-constants';" },
];

const SENIORITY_SELFTEST_CASES = [
  { want: 1, name: 'a multiline getRoleLevel comparison', src: 'getRoleLevel(role)\n <= 35' },
  { want: 1, name: 'a reversed rank comparison', src: '35 >= getRoleLevel(role)' },
  { want: 1, name: 'a multiline rank-table comparison', src: '(ROLE_HIERARCHY\n [role] ?? 0) <= 35' },
  { want: 0, name: 'the learner-restriction direction', src: '(ROLE_HIERARCHY[role] ?? 0) >= 80' },
  { want: 1, name: 'a local getRoleLevel variable keeps rank provenance', src: 'const rank = getRoleLevel(role); if (rank <= 35) allow();' },
  { want: 1, name: 'a local multiline table variable keeps rank provenance', src: 'const rank = ROLE_HIERARCHY\n[role]; if (rank <= 35) allow();' },
  { want: 1, name: 'a later assignment keeps rank provenance', src: 'let rank; rank = getRoleLevel(role); if (rank <= 35) allow();' },
];

export function selftest() {
  const failures = SELFTEST_CASES.flatMap((c) => {
    const got = callSitesIn(c.src).length;
    return got === c.want ? [] : [`expected ${c.want} call(s), got ${got} — ${c.name}`];
  });
  for (const test of SENIORITY_SELFTEST_CASES) {
    const got = seniorityTestsIn(test.src).length;
    if (got !== test.want) {
      failures.push(
        `expected ${test.want} seniority test(s), got ${got} — ${test.name}`,
      );
    }
  }

  // The old aggregate floor passed this exact shape: the healthy root alone
  // met the combined count while the edge root contributed zero files.
  const missingOne = collectFlooredRoots(
    [
      ['edge', 2],
      ['backend', 2],
    ],
    (root) => (root === 'edge' ? [] : ['b1.ts', 'b2.ts', 'b3.ts', 'b4.ts']),
  );
  if (
    missingOne.floorFailures.length !== 1 ||
    !missingOne.floorFailures[0].includes('under edge')
  ) {
    failures.push('a missing root was masked by the other root\'s file count');
  }

  // Validation must not discard the independently scanned corpora: the main
  // detector still needs every file from every healthy root.
  const preserved = collectFlooredRoots(
    [
      ['edge', 1],
      ['backend', 2],
    ],
    (root) => (root === 'edge' ? ['e.ts'] : ['b1.ts', 'b2.ts']),
  );
  if (
    preserved.floorFailures.length !== 0 ||
    preserved.files.join(',') !== 'e.ts,b1.ts,b2.ts'
  ) {
    failures.push('per-root validation did not preserve every scanned corpus');
  }

  return failures;
}

function main() {
  const failures = selftest();
  if (failures.length > 0) {
    console.error('FAIL: rank-gate detector selftest failed —');
    failures.forEach((f) => console.error(`  ${f}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log(
      `PASS: detector + floor selftest — ${SELFTEST_CASES.length + SENIORITY_SELFTEST_CASES.length + 2} shapes classified correctly`,
    );
    return;
  }

  const { files, floorFailures } = collectFlooredRoots(ROOTS);
  if (floorFailures.length > 0) {
    console.error('FAIL: one or more role-rank scan roots did not meet their own floor:');
    floorFailures.forEach((failure) => console.error(`  ${failure}`));
    console.error('  A moved tree must not read as "no rank gates" (INV-VERIFY-002).');
    process.exit(1);
  }

  const undeclared = [];
  const seniority = [];
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    // The dangerous DIRECTION is checked in every file, allowlisted or not:
    // being declared as "may reference the rank table" is not permission to ask
    // "is this rank senior enough to read this record".
    if (!MAY_ASK_SENIORITY.has(file)) {
      seniorityTestsIn(source).forEach((h) =>
        seniority.push(`${file}:${h.line}: ${h.text.slice(0, 100)}`),
      );
    }
    const hits = callSitesIn(source);
    if (hits.length === 0) continue;
    if (ALLOWED.has(file)) continue;
    hits.forEach((h) => undeclared.push(`${file}:${h.line}: ${h.text.slice(0, 100)}`));
  }

  if (seniority.length > 0) {
    console.error(
      'FAIL: a role rank is being asked the SENIOR-ENOUGH question outside the\n' +
        '      invitation/impersonation ceilings. `rank <= N` reads "senior\n' +
        '      enough, therefore allow" — the comparison that admitted vendor(1),\n' +
        '      platform_admin(5) and bursar/finance/professor(35) to a child\'s\n' +
        '      academic record in four edge functions:',
    );
    seniority.forEach((u) => console.error(`  ${u}`));
    process.exit(1);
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

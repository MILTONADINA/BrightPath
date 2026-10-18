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
  ['packages/shared/src', 5],
];
const DART_ROOTS = [
  ['apps/flutter/lib', 350],
  ['packages/dart-sdk/lib', 450],
];

const BASE_RANK_PREDICATES = new Set([
  'isReportPrivileged',
  'anyRolePrivileged',
  'getRoleLevel',
]);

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
    'backend/src/settings/settings-role-descriptions.helper.ts',
    'presentation-only role catalogue; tiers supply labels and grant no capability or record access',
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
    'backend/src/exams/exams.controller.ts',
    'calls the end-user-tier predicate to restrict exam seating/timetables for learners',
  ],
  [
    'backend/src/grades/grades-learner-visibility.helper.ts',
    'end-user-tier test (>=80): hides unreleased grades from learners',
  ],
  [
    'backend/src/grades/grades-academic-reports.controller.ts',
    'calls the end-user-tier predicate to restrict learner academic reports',
  ],
  [
    'backend/src/grades/grades-academic-standing.controller.ts',
    'calls the end-user-tier predicate to restrict learner academic standing',
  ],
  [
    'backend/src/grades/grades-read.controller.ts',
    'calls the end-user-tier predicate to restrict learner grade reads',
  ],
  [
    'backend/src/grades/grades-route-caller.helper.ts',
    'calls the centralized end-user-tier predicate so learner routes receive stricter record scope',
  ],
  [
    'backend/src/grades/grades-student-report.controller.ts',
    'calls the end-user-tier predicate to restrict learner report reads',
  ],
  [
    'backend/src/files/file-read-authz.helper.ts',
    'end-user-tier test (>=80): selects the relationship a PARENT/STUDENT caller must hold (the student, or a linked guardian) instead of the staff school-scope rule; the read itself is authorized by the relationship (INV-AUTHZ-029), never by the rank',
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
    'backend/src/institution/services/jss-clubs-fk-guard.ts',
    'calls the end-user-tier predicate to restrict student club membership writes',
  ],
  [
    'backend/src/institution/services/secondary-university.service.ts',
    'calls the end-user-tier predicate to restrict learner institution records',
  ],
  [
    'backend/src/tvet/tvet-attachments.helpers.ts',
    'end-user-tier test (>=80): restricts a learner to their own attachment',
  ],
  [
    'backend/src/tvet/tvet-logbook-entries.service.ts',
    'calls the end-user-tier predicate to restrict student logbook entries',
  ],
  [
    'backend/src/tvet/tvet-logbook.service.ts',
    'calls the end-user-tier predicate to restrict student logbooks',
  ],

  // ── Role ASSIGNMENT ceilings (portal mirror of the backend rule) ──────────
  [
    'apps/portal/src/components/admin/edit-user-role-policy.ts',
    'an editor may not grant a role above their own — a ranking question',
  ],
  [
    'apps/portal/src/components/admin/EditUserRoleDialog.tsx',
    'calls the role-assignment ceiling when enabling role choices',
  ],
  [
    'apps/portal/src/components/onboarding/steps/RolesInvitesStep.tsx',
    'calls the role-assignment ceiling when listing invitational roles',
  ],
  [
    'apps/portal/src/components/staff/AddStaffDialog.tsx',
    'calls the role-assignment ceiling when listing staff roles',
  ],
  [
    'apps/portal/src/lib/constants/roles.ts',
    'defines the hierarchy and the assignment ceiling built on it',
  ],
  [
    'apps/portal/src/lib/rbac/role-definitions-platform.ts',
    'copies the canonical platform-admin level into presentation metadata; explicit permissions, not levels, grant capabilities',
  ],
  [
    'apps/portal/src/lib/rbac/role-definitions-support-university.ts',
    'copies canonical levels into presentation metadata; explicit permissions, not levels, grant capabilities',
  ],
  [
    'apps/portal/src/lib/rbac/role-definitions-tvet-support.ts',
    'copies canonical levels into presentation metadata; explicit permissions, not levels, grant capabilities',
  ],
  [
    'apps/portal/src/lib/rbac/role-definitions-university-tvet.ts',
    'copies canonical levels into presentation metadata; explicit permissions, not levels, grant capabilities',
  ],
  [
    'packages/shared/src/roles/constants.ts',
    'selects a presentation-only primary-role label; it grants no capability or record access',
  ],
]);

/**
 * The DANGEROUS direction when it controls access.
 *
 * `rank <= N` reads "senior enough, therefore allow" — the comparison that
 * admitted bursar/finance/exam_officer/professor (35), vendor (1) and
 * platform_admin (5) to a child's academic record in four separate edge
 * functions. `rank >= 80` reads "this is an end user, therefore restrict",
 * whose fail direction is safe. Declared invitation/impersonation ceilings may
 * ask the senior-enough question because granting a role above your own is
 * genuinely what a ranking is for. A declared presentation-only selector may
 * compare ranks too, provided its result grants no capability or record access.
 */
const MAY_ASK_SENIORITY = new Set([
  'supabase/functions/_shared/invitation-roles.ts',
  'supabase/functions/generate-pdf-report/report-projection.ts',
  'supabase/functions/generate-pdf-report/index.ts',
  'backend/src/onboarding/invitation-role-ceiling.ts',
  'backend/src/auth/impersonation.service.ts',
  'backend/src/auth/app-roles.ts',
  'backend/src/settings/settings-role-descriptions.helper.ts',
  'apps/portal/src/components/admin/edit-user-role-policy.ts',
  'apps/portal/src/lib/constants/roles.ts',
  'packages/shared/src/roles/constants.ts',
]);

function unwrapExpression(node) {
  let current = node;
  while (
    current &&
    (ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isNonNullExpression(current) ||
      ts.isTypeAssertionExpression(current))
  ) {
    current = current.expression;
  }
  return current;
}

function propertyText(node) {
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return null;
}

/**
 * Resolve rank provenance from AST bindings rather than literal spellings.
 *
 * INV-VERIFY-011 / R121-7: the prior parser recognized only the bare names
 * `ROLE_HIERARCHY` and `getRoleLevel`. Import renames, namespace access, local
 * aliases, dot access and project wrappers therefore erased the guarded rank
 * identity. This fixed-point resolver follows those equivalent bindings before
 * either the call-site or dangerous-direction classifier runs.
 */
function rankContext(source, predicateSeeds = BASE_RANK_PREDICATES) {
  const sourceFile = ts.createSourceFile(
    'role-rank.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const rankTables = new Set(['ROLE_HIERARCHY']);
  const rankPredicates = new Set([
    ...BASE_RANK_PREDICATES,
    ...predicateSeeds,
  ]);
  const rankNamespaces = new Set();
  const rankValues = new Set();
  const predicateFunctions = new Set();
  const aliases = [];
  const objectBindings = [];
  const valueBindings = [];
  const functions = [];

  function recordFunction(name, body, parameters = []) {
    if (name && body) functions.push({ name, body, parameters });
  }

  function collect(node) {
    if (ts.isImportDeclaration(node) && node.importClause?.namedBindings) {
      const bindings = node.importClause.namedBindings;
      if (ts.isNamespaceImport(bindings)) {
        rankNamespaces.add(bindings.name.text);
      } else {
        for (const specifier of bindings.elements) {
          const imported = specifier.propertyName?.text ?? specifier.name.text;
          if (imported === 'ROLE_HIERARCHY') {
            rankTables.add(specifier.name.text);
          }
          if (rankPredicates.has(imported)) {
            rankPredicates.add(specifier.name.text);
          }
        }
      }
    }
    if (ts.isVariableDeclaration(node) && node.initializer) {
      if (ts.isIdentifier(node.name)) {
        aliases.push({ name: node.name.text, value: node.initializer });
        valueBindings.push({ name: node.name.text, value: node.initializer });
        if (
          ts.isArrowFunction(node.initializer) ||
          ts.isFunctionExpression(node.initializer)
        ) {
          recordFunction(
            node.name.text,
            node.initializer.body,
            node.initializer.parameters,
          );
        }
      } else if (ts.isObjectBindingPattern(node.name)) {
        for (const element of node.name.elements) {
          if (!ts.isIdentifier(element.name)) continue;
          objectBindings.push({
            name: element.name.text,
            property: propertyText(element.propertyName ?? element.name),
            value: node.initializer,
          });
        }
      }
    }
    if (
      ts.isBinaryExpression(node) &&
      node.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      ts.isIdentifier(node.left)
    ) {
      aliases.push({ name: node.left.text, value: node.right });
      valueBindings.push({ name: node.left.text, value: node.right });
    }
    if (ts.isFunctionDeclaration(node) && node.name) {
      recordFunction(node.name.text, node.body, node.parameters);
    }
    if (ts.isMethodDeclaration(node) && node.body) {
      recordFunction(propertyText(node.name), node.body, node.parameters);
    }
    if (
      ts.isPropertyAssignment(node) &&
      (ts.isArrowFunction(node.initializer) ||
        ts.isFunctionExpression(node.initializer))
    ) {
      recordFunction(
        propertyText(node.name),
        node.initializer.body,
        node.initializer.parameters,
      );
    }
    ts.forEachChild(node, collect);
  }
  collect(sourceFile);

  function isNamespaceMember(node, names) {
    const current = unwrapExpression(node);
    if (
      ts.isPropertyAccessExpression(current) &&
      ts.isIdentifier(current.expression) &&
      rankNamespaces.has(current.expression.text)
    ) {
      return names.has(current.name.text);
    }
    if (
      ts.isElementAccessExpression(current) &&
      ts.isIdentifier(current.expression) &&
      rankNamespaces.has(current.expression.text) &&
      current.argumentExpression
    ) {
      const name = propertyText(unwrapExpression(current.argumentExpression));
      return name !== null && names.has(name);
    }
    return false;
  }

  function isRankTableReference(node) {
    const current = unwrapExpression(node);
    return (
      (ts.isIdentifier(current) && rankTables.has(current.text)) ||
      isNamespaceMember(current, new Set(['ROLE_HIERARCHY']))
    );
  }

  function isRankLookup(node) {
    const current = unwrapExpression(node);
    return (
      (ts.isElementAccessExpression(current) ||
        ts.isPropertyAccessExpression(current)) &&
      isRankTableReference(current.expression)
    );
  }

  function rankEnumerationKind(node) {
    const current = unwrapExpression(node);
    if (!ts.isCallExpression(current) || current.arguments.length === 0) {
      return null;
    }
    const callee = unwrapExpression(current.expression);
    if (
      !ts.isPropertyAccessExpression(callee) ||
      !ts.isIdentifier(callee.expression) ||
      callee.expression.text !== 'Object' ||
      !['entries', 'values', 'keys'].includes(callee.name.text) ||
      !isRankTableReference(current.arguments[0])
    ) {
      return null;
    }
    return callee.name.text;
  }

  function isRankEnumeration(node) {
    return rankEnumerationKind(node) !== null;
  }

  function isRankPredicateReference(node) {
    const current = unwrapExpression(node);
    if (ts.isIdentifier(current)) return rankPredicates.has(current.text);
    // Property names alone are not bindings: once one rank wrapper happened to
    // be named `findAll`, treating every `service.findAll()` as that wrapper
    // tainted unrelated code. Namespace imports are the only resolved member
    // binding available without guessing from spelling (INV-VERIFY-011).
    return isNamespaceMember(current, rankPredicates);
  }

  function isRankCall(node) {
    const current = unwrapExpression(node);
    return (
      ts.isCallExpression(current) &&
      isRankPredicateReference(current.expression)
    );
  }

  function expressionContainsRank(node, includeTableReference = false) {
    let found = false;
    function visit(child) {
      if (
        isRankLookup(child) ||
        isRankCall(child) ||
        (ts.isIdentifier(child) && rankValues.has(child.text)) ||
        (includeTableReference && isRankTableReference(child))
      ) {
        found = true;
        return;
      }
      if (!found) ts.forEachChild(child, visit);
    }
    visit(node);
    return found;
  }

  function isRankDerivedExpression(node) {
    const current = unwrapExpression(node);
    if (
      isRankLookup(current) ||
      isRankEnumeration(current) ||
      isRankCall(current) ||
      isRankTableReference(current) ||
      (ts.isIdentifier(current) && rankValues.has(current.text))
    ) return true;
    if (ts.isSpreadElement(current)) {
      return isRankDerivedExpression(current.expression);
    }
    if (ts.isObjectLiteralExpression(current)) {
      return current.properties.some((property) => {
        if (ts.isPropertyAssignment(property)) {
          return isRankDerivedExpression(property.initializer);
        }
        if (ts.isShorthandPropertyAssignment(property)) {
          return rankValues.has(property.name.text);
        }
        if (ts.isSpreadAssignment(property)) {
          return isRankDerivedExpression(property.expression);
        }
        return false;
      });
    }
    if (
      ts.isPrefixUnaryExpression(current) ||
      ts.isPostfixUnaryExpression(current)
    ) {
      return isRankDerivedExpression(current.operand);
    }
    if (ts.isBinaryExpression(current)) {
      return (
        isRankDerivedExpression(current.left) ||
        isRankDerivedExpression(current.right)
      );
    }
    if (ts.isConditionalExpression(current)) {
      return (
        isRankDerivedExpression(current.condition) ||
        isRankDerivedExpression(current.whenTrue) ||
        isRankDerivedExpression(current.whenFalse)
      );
    }
    if (ts.isArrowFunction(current) || ts.isFunctionExpression(current)) {
      return resultContainsRank(current.body);
    }
    if (ts.isCallExpression(current)) {
      const callee = unwrapExpression(current.expression);
      const aggregateName = ts.isPropertyAccessExpression(callee)
        ? callee.name.text
        : ts.isIdentifier(callee)
          ? callee.text
          : '';
      if (
        ['max', 'min', 'every', 'some', 'filter', 'map', 'reduce'].includes(
          aggregateName,
        )
      ) {
        return current.arguments.some(isRankDerivedExpression);
      }
    }
    return false;
  }

  function resultContainsRank(body) {
    if (!ts.isBlock(body)) return isRankDerivedExpression(body);
    let found = false;
    function visit(node) {
      if (found) return;
      if (ts.isReturnStatement(node) && node.expression) {
        found = isRankDerivedExpression(node.expression);
        return;
      }
      // A nested callback's return is not the enclosing function's result.
      if (
        node !== body &&
        (ts.isFunctionDeclaration(node) ||
          ts.isFunctionExpression(node) ||
          ts.isArrowFunction(node) ||
          ts.isMethodDeclaration(node))
      ) return;
      ts.forEachChild(node, visit);
    }
    visit(body);
    return found;
  }

  function markRankEnumerationCallbackValues() {
    let marked = false;
    function markIdentifier(node) {
      if (node && ts.isIdentifier(node) && !rankValues.has(node.text)) {
        rankValues.add(node.text);
        marked = true;
      }
    }
    function visit(node) {
      if (ts.isCallExpression(node)) {
        const callee = unwrapExpression(node.expression);
        if (
          ts.isPropertyAccessExpression(callee) &&
          callee.name.text === 'map'
        ) {
          const kind = rankEnumerationKind(callee.expression);
          const callback = node.arguments[0];
          const parameter =
            callback &&
            (ts.isArrowFunction(callback) || ts.isFunctionExpression(callback))
              ? callback.parameters[0]?.name
              : null;
          if (kind === 'entries' && parameter && ts.isArrayBindingPattern(parameter)) {
            markIdentifier(parameter.elements[1]?.name);
          } else if (kind === 'values') {
            markIdentifier(parameter);
          }
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(sourceFile);
    return marked;
  }

  let changed = true;
  while (changed) {
    changed = false;
    if (markRankEnumerationCallbackValues()) changed = true;
    for (const binding of aliases) {
      if (!rankTables.has(binding.name) && isRankTableReference(binding.value)) {
        rankTables.add(binding.name);
        changed = true;
      }
      if (
        !rankPredicates.has(binding.name) &&
        isRankPredicateReference(binding.value)
      ) {
        rankPredicates.add(binding.name);
        changed = true;
      }
    }
    for (const binding of objectBindings) {
      const fromNamespace =
        ts.isIdentifier(unwrapExpression(binding.value)) &&
        rankNamespaces.has(unwrapExpression(binding.value).text);
      if (!fromNamespace) continue;
      if (binding.property === 'ROLE_HIERARCHY' && !rankTables.has(binding.name)) {
        rankTables.add(binding.name);
        changed = true;
      }
      if (
        binding.property &&
        rankPredicates.has(binding.property) &&
        !rankPredicates.has(binding.name)
      ) {
        rankPredicates.add(binding.name);
        changed = true;
      }
    }
    for (const binding of valueBindings) {
      if (
        !rankValues.has(binding.name) &&
        isRankDerivedExpression(binding.value)
      ) {
        rankValues.add(binding.name);
        changed = true;
      }
    }
    for (const fn of functions) {
      if (
        !rankPredicates.has(fn.name) &&
        resultContainsRank(fn.body)
      ) {
        rankPredicates.add(fn.name);
        predicateFunctions.add(fn.name);
        changed = true;
      } else if (
        rankPredicates.has(fn.name) &&
        resultContainsRank(fn.body)
      ) {
        predicateFunctions.add(fn.name);
      }
    }
    function propagateCallArguments(node) {
      if (ts.isCallExpression(node)) {
        const callee = unwrapExpression(node.expression);
        const name = ts.isIdentifier(callee) ? callee.text : null;
        if (name) {
          for (const fn of functions.filter((candidate) => candidate.name === name)) {
            fn.parameters.forEach((parameter, index) => {
              if (
                ts.isIdentifier(parameter.name) &&
                node.arguments[index] &&
                isRankDerivedExpression(node.arguments[index]) &&
                !rankValues.has(parameter.name.text)
              ) {
                rankValues.add(parameter.name.text);
                changed = true;
              }
            });
          }
        }
      }
      ts.forEachChild(node, propagateCallArguments);
    }
    propagateCallArguments(sourceFile);
  }

  return {
    sourceFile,
    rankValues,
    rankPredicates,
    predicateFunctions,
    isRankTableReference,
    isRankLookup,
    isRankEnumeration,
    isRankCall,
    isRankDerivedExpression,
    expressionContainsRank,
  };
}

export function projectRankPredicateNames(sources) {
  const names = new Set(BASE_RANK_PREDICATES);
  let changed = true;
  while (changed) {
    changed = false;
    for (const source of sources) {
      const context = rankContext(source, names);
      for (const name of context.predicateFunctions) {
        if (!names.has(name)) {
          names.add(name);
          changed = true;
        }
      }
    }
  }
  return names;
}

export function seniorityTestsIn(source, predicateNames = BASE_RANK_PREDICATES) {
  const context = rankContext(source, predicateNames);
  const { sourceFile } = context;
  const hits = [];

  function containsRank(node) {
    return context.isRankDerivedExpression(node);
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
export function callSitesIn(source, predicateNames = BASE_RANK_PREDICATES) {
  const context = rankContext(source, predicateNames);
  const { sourceFile } = context;
  const hits = [];
  function visit(node) {
    if (
      context.isRankCall(node) ||
      context.isRankLookup(node) ||
      context.isRankEnumeration(node)
    ) {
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

function walkDart(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'build' && entry.name !== '.dart_tool') walkDart(path, out);
    } else if (/\.dart$/.test(entry.name)) out.push(path);
  }
  return out;
}

function stripDartCommentsAndStrings(source) {
  let out = '';
  let index = 0;
  let state = 'code';
  let quote = '';
  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];
    if (state === 'code' && char === '/' && next === '/') {
      state = 'line-comment';
      out += '  ';
      index += 2;
      continue;
    }
    if (state === 'code' && char === '/' && next === '*') {
      state = 'block-comment';
      out += '  ';
      index += 2;
      continue;
    }
    if (state === 'code' && (char === "'" || char === '"')) {
      state = 'string';
      quote = char;
      out += ' ';
      index += 1;
      continue;
    }
    if (state === 'line-comment') {
      if (char === '\n') {
        state = 'code';
        out += '\n';
      } else out += ' ';
      index += 1;
      continue;
    }
    if (state === 'block-comment') {
      if (char === '*' && next === '/') {
        state = 'code';
        out += '  ';
        index += 2;
      } else {
        out += char === '\n' ? '\n' : ' ';
        index += 1;
      }
      continue;
    }
    if (state === 'string') {
      if (char === '\\') {
        out += '  ';
        index += 2;
      } else if (char === quote) {
        state = 'code';
        out += ' ';
        index += 1;
      } else {
        out += char === '\n' ? '\n' : ' ';
        index += 1;
      }
      continue;
    }
    out += char;
    index += 1;
  }
  return out;
}

/** Dart rank uses are zero-baseline: new Flutter authorization uses capabilities. */
export function dartRankUsesIn(source) {
  const clean = stripDartCommentsAndStrings(source);
  const patterns = [
    /\bgetRoleLevel\s*\(/g,
    /\bROLE_HIERARCHY\s*\[/g,
    /\b(?:roleLevel|role_level|roleRank|role_rank)\s*\[/g,
  ];
  const lines = [];
  for (const pattern of patterns) {
    for (const match of clean.matchAll(pattern)) {
      lines.push(clean.slice(0, match.index).split('\n').length);
    }
  }
  return [...new Set(lines)].sort((a, b) => a - b);
}

export function dartSeniorityTestsIn(source) {
  const clean = stripDartCommentsAndStrings(source);
  const rank = String.raw`(?:getRoleLevel\s*\([^)]*\)|ROLE_HIERARCHY\s*\[[^\]]+\]|(?:roleLevel|role_level|roleRank|role_rank)\s*\[[^\]]+\])`;
  const patterns = [
    new RegExp(`${rank}(?:\\s*\\?\\?\\s*[^)\\s]+)?\\s*\\)?\\s*<=`, 'g'),
    new RegExp(`>=\\s*\\(?\\s*${rank}`, 'g'),
  ];
  const lines = [];
  for (const pattern of patterns) {
    for (const match of clean.matchAll(pattern)) {
      lines.push(clean.slice(0, match.index).split('\n').length);
    }
  }
  return [...new Set(lines)].sort((a, b) => a - b);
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

export function validateAllowedEntries(
  allowed,
  scannedFiles,
  hitFiles,
  mayAskSeniority = new Set(),
) {
  const failures = [];
  const scanned = new Set(scannedFiles);
  for (const [file, reason] of allowed) {
    if (!scanned.has(file)) {
      failures.push(`${file} is allowlisted but was not scanned`);
    } else if (!hitFiles.has(file)) {
      failures.push(`${file} is allowlisted but resolves no rank call site`);
    }
    if (reason.trim().length === 0) {
      failures.push(`${file} is allowlisted without a reason`);
    }
  }
  for (const file of mayAskSeniority) {
    if (!allowed.has(file)) {
      failures.push(`${file} may ask seniority but is absent from ALLOWED`);
    }
  }
  return failures;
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
  { want: 1, name: 'a local rank-table alias', src: 'const levels = ROLE_HIERARCHY; levels[role];' },
  { want: 1, name: 'a renamed rank-table import', src: "import { ROLE_HIERARCHY as LEVELS } from './roles'; LEVELS[role];" },
  { want: 1, name: 'a namespace rank-table import', src: "import * as Ranks from './roles'; Ranks.ROLE_HIERARCHY[role];" },
  { want: 1, name: 'a dot-access rank-table lookup', src: 'const level = ROLE_HIERARCHY.bursar;' },
  { want: 1, name: 'an Object.entries rank-table enumeration', src: 'Object.entries(ROLE_HIERARCHY).map(([role, level]) => label(role, level));' },
  { want: 1, name: 'a renamed rank-helper import', src: "import { getRoleLevel as levelOf } from './roles'; levelOf(role);" },
  { want: 1, name: 'a local rank-helper alias', src: 'const levelOf = getRoleLevel; levelOf(role);' },
  {
    want: 2,
    name: 'a project wrapper returning a locally aliased rank lookup',
    src: 'function getRoleHierarchyLevel(roles) { const levels = ROLE_HIERARCHY; return levels[roles[0]]; } getRoleHierarchyLevel(roles);',
  },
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
  { want: 1, name: 'a local table alias keeps seniority provenance', src: 'const levels = ROLE_HIERARCHY; levels[role] <= 35;' },
  { want: 1, name: 'a renamed table import keeps seniority provenance', src: "import { ROLE_HIERARCHY as LEVELS } from './roles'; LEVELS[role] <= 35;" },
  { want: 1, name: 'a namespace table import keeps seniority provenance', src: "import * as Ranks from './roles'; Ranks.ROLE_HIERARCHY[role] <= 35;" },
  { want: 1, name: 'dot access keeps seniority provenance', src: 'ROLE_HIERARCHY.bursar <= 35;' },
  { want: 1, name: 'a renamed helper import keeps seniority provenance', src: "import { getRoleLevel as levelOf } from './roles'; levelOf(role) <= 35;" },
  {
    want: 1,
    name: 'a returned wrapper keeps seniority provenance',
    src: 'const rankOf = (role) => getRoleLevel(role); rankOf(role) <= 35;',
  },
  {
    want: 1,
    name: 'Object.entries callback and callee parameters keep rank provenance',
    src: 'function tierFor(level) { return tiers.find((tier) => level <= tier.max); } Object.entries(ROLE_HIERARCHY).map(([role, hierarchy_level]) => tierFor(hierarchy_level));',
  },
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

  const transitiveNames = projectRankPredicateNames([
    'export function rankOf(role) { return getRoleLevel(role); }',
    'export const getRank = (role) => rankOf(role);',
  ]);
  const transitiveConsumer =
    "import { getRank as hierarchyOf } from './rank'; hierarchyOf(role) <= 35;";
  if (
    callSitesIn(transitiveConsumer, transitiveNames).length !== 1 ||
    seniorityTestsIn(transitiveConsumer, transitiveNames).length !== 1
  ) {
    failures.push('a renamed transitive project wrapper lost rank provenance');
  }

  const objectWrappedNames = projectRankPredicateNames([
    'function getMaxRoleLevel(role) { const maxLevel = 100 - getRoleLevel(role); return { maxLevel }; }',
  ]);
  if (!objectWrappedNames.has('getMaxRoleLevel')) {
    failures.push('an object-wrapped rank result lost rank provenance');
  }

  const staleAllowed = validateAllowedEntries(
    new Map([['stale.ts', 'a reason']]),
    ['stale.ts'],
    new Set(),
  );
  if (
    staleAllowed.length !== 1 ||
    !staleAllowed[0].includes('resolves no rank call site')
  ) {
    failures.push('a stale allowlist entry passed without a resolved call site');
  }

  const liveAllowed = validateAllowedEntries(
    new Map([['live.ts', 'ranking is required']]),
    ['live.ts'],
    new Set(['live.ts']),
    new Set(['live.ts']),
  );
  if (liveAllowed.length !== 0) {
    failures.push('a scanned, resolved, reasoned allowlist entry was rejected');
  }

  const dartProbe =
    "const roleLevel = <String,int>{'bursar':35}; " +
    'bool canSee(String r) => (roleLevel[r] ?? 99) <= 35;';
  if (dartRankUsesIn(dartProbe).length !== 1 || dartSeniorityTestsIn(dartProbe).length !== 1) {
    failures.push('a Dart senior-enough role-level comparison was invisible');
  }
  const dartNoise =
    "// roleLevel[r] <= 35\nconst note = 'getRoleLevel(role) <= 35';";
  if (dartRankUsesIn(dartNoise).length !== 0 || dartSeniorityTestsIn(dartNoise).length !== 0) {
    failures.push('Dart comments/strings were misclassified as authorization gates');
  }
  if (MAY_ASK_SENIORITY.has('backend/src/users/users-roles.service.ts')) {
    failures.push('read-only users-roles metadata was exempted from seniority checks');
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
      `PASS: detector + floor selftest — ${SELFTEST_CASES.length + SENIORITY_SELFTEST_CASES.length + 9} shapes classified correctly`,
    );
    return;
  }

  const { files, floorFailures } = collectFlooredRoots(ROOTS);
  const { files: dartFiles, floorFailures: dartFloorFailures } =
    collectFlooredRoots(DART_ROOTS, walkDart);
  if (floorFailures.length > 0 || dartFloorFailures.length > 0) {
    console.error('FAIL: one or more role-rank scan roots did not meet their own floor:');
    [...floorFailures, ...dartFloorFailures].forEach((failure) => console.error(`  ${failure}`));
    console.error('  A moved tree must not read as "no rank gates" (INV-VERIFY-002).');
    process.exit(1);
  }

  const undeclared = [];
  const seniority = [];
  const sources = new Map(
    files.map((file) => [file, readFileSync(file, 'utf8')]),
  );
  const predicateNames = projectRankPredicateNames(sources.values());
  const allowedHitFiles = new Set();
  for (const file of files) {
    const source = sources.get(file);
    // The dangerous DIRECTION is checked in every file, allowlisted or not:
    // being declared as "may reference the rank table" is not permission to ask
    // "is this rank senior enough to read this record".
    if (!MAY_ASK_SENIORITY.has(file)) {
      seniorityTestsIn(source, predicateNames).forEach((h) =>
        seniority.push(`${file}:${h.line}: ${h.text.slice(0, 100)}`),
      );
    }
    const hits = callSitesIn(source, predicateNames);
    if (hits.length === 0) continue;
    if (ALLOWED.has(file)) {
      allowedHitFiles.add(file);
      continue;
    }
    hits.forEach((h) => undeclared.push(`${file}:${h.line}: ${h.text.slice(0, 100)}`));
  }
  for (const file of dartFiles) {
    const source = readFileSync(file, 'utf8');
    dartSeniorityTestsIn(source).forEach((line) =>
      seniority.push(`${file}:${line}: Dart role rank asks the senior-enough question`),
    );
    dartRankUsesIn(source).forEach((line) =>
      undeclared.push(`${file}:${line}: Dart role rank use has no declared ranking policy`),
    );
  }

  const allowlistFailures = validateAllowedEntries(
    ALLOWED,
    files,
    allowedHitFiles,
    MAY_ASK_SENIORITY,
  );
  if (allowlistFailures.length > 0) {
    console.error(
      'FAIL: role-rank allowlist entries must resolve to scanned call sites ' +
        '(INV-VERIFY-011):',
    );
    allowlistFailures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }

  if (seniority.length > 0) {
    console.error(
      'FAIL: a role rank is being asked the SENIOR-ENOUGH question outside a\n' +
        '      declared non-authorization ranking site. `rank <= N` reads "senior\n' +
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
    `PASS: ${files.length + dartFiles.length} source files — every role-rank call site is declared ` +
      `(${ALLOWED.size} allowed, all others use capabilities)`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();

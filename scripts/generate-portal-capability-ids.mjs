#!/usr/bin/env node
/**
 * Feature 41 FR-009.a: the ids GET /me/capabilities can emit, generated for the
 * portal tests from the backend's sources of truth. Never edit the JSON by
 * hand.
 *
 *   node scripts/generate-portal-capability-ids.mjs --write   regenerate
 *   node scripts/generate-portal-capability-ids.mjs --check   exit 1 on drift
 *
 * The sources are read with the TypeScript parser. An entry that is not a
 * string literal stops the run: a list that could silently lose ids is refused.
 * The freshness test imports the two readers and gives them the source texts.
 *
 * Two runtimes are listed. `capability_ids` is everything a release runtime can
 * emit under a signed profile. `staging` is what a non-restricted stack
 * publishes to each role: a school role gets its requirement ids, and the approve
 * duty `<id>:APPROVE` where approve-duty-publication.helper.ts publishes it
 * beside its manifest row; the platform operator gets what
 * staging-operator-publication.helper.ts declares: its role ids except those no
 * platform route admits and those whose route still carries a role rule, plus
 * the operator route ids.
 *
 * Two ids reach a person without any role: a school capability, to the holder of
 * a stored school grant (FR-009a), and a record screen's list id, to a
 * school-named approver (record-screen-publication.helper.ts). Both are listed
 * as holder groups, with only the ids no role, route, admission or owner list
 * already declares, so a role-held id is still judged by its role.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROLE_CATALOGUE = 'backend/src/auth/role-grants/first-school-role.catalogue.ts';
const PLATFORM_ROUTES = 'backend/src/ux-journeys/platform-operator-operations.helper.ts';
const OWNER_OPERATIONS = 'backend/src/auth/role-grants/tenant-owner-operations.catalogue.ts';
const STAGING_OPERATOR = 'backend/src/ux-journeys/staging-operator-publication.helper.ts';
const APPROVE_DUTIES = 'backend/src/ux-journeys/approve-duty-publication.helper.ts';
const ADMISSIONS = 'backend/src/auth/role-grants/pending-route-admissions.ts';
const SCHOOL_CATALOGUE = 'backend/src/auth/role-grants/school-capability.catalogue.ts';
const RECORD_APPROVERS = 'backend/src/ux-journeys/record-screen-publication.helper.ts';
const OUTPUT = 'apps/portal/src/tests/support/capability-ids.generated.json';
const OWNER_OUTPUT = 'packages/shared/src/capabilities/tenant-owner-operations.generated.ts';

const ts = createRequire(path.join(ROOT, 'apps/portal/package.json'))('typescript');

/** The expression under Object.freeze(...), `as const` and parentheses. */
function unwrap(node) {
  if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isParenthesizedExpression(node)) {
    return unwrap(node.expression);
  }
  if (ts.isCallExpression(node) && node.expression.getText() === 'Object.freeze') {
    return unwrap(node.arguments[0]);
  }
  return node;
}

function declared(file, text, name) {
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (declaration.name.getText() === name && declaration.initializer) return unwrap(declaration.initializer);
    }
  }
  throw new Error(`${file}: ${name} is not declared`);
}

function parse(file, text) {
  return ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
}

/** The controller files whose operator routes still carry a role rule. */
function roleRuledIds(helperText, read) {
  const ruled = declared(STAGING_OPERATOR, helperText, 'ROLE_RULED_ROUTES');
  if (!ts.isObjectLiteralExpression(ruled)) throw new Error('ROLE_RULED_ROUTES: expected an object literal');
  const imports = new Map();
  for (const statement of parse(STAGING_OPERATOR, helperText).statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause?.namedBindings) continue;
    if (!ts.isNamedImports(statement.importClause.namedBindings)) continue;
    for (const element of statement.importClause.namedBindings.elements) {
      imports.set(element.name.text, statement.moduleSpecifier.text);
    }
  }
  return ruled.properties.filter((property) => {
    const controller = property.initializer.properties.find((entry) => entry.name.getText() === 'controller');
    const specifier = imports.get(controller.initializer.getText());
    if (!specifier) throw new Error(`ROLE_RULED_ROUTES: no import for ${controller.initializer.getText()}`);
    const file = `${path.posix.join(path.posix.dirname(STAGING_OPERATOR), specifier)}.ts`;
    return /@UseGuards\([^)]*\bRolesGuard\b/.test(read(file));
  }).map((property) => property.name.text);
}

/** What a non-restricted stack publishes to each role, from the source texts `read` returns. */
export function stagingIdsFrom(read) {
  const catalogueText = read(ROLE_CATALOGUE);
  const roles = declared(ROLE_CATALOGUE, catalogueText, 'ROLE_CAPABILITIES');
  const helperText = read(STAGING_OPERATOR);
  const unrouted = declared(STAGING_OPERATOR, helperText, 'NO_PLATFORM_ROUTE');
  if (!ts.isNewExpression(unrouted)) throw new Error('NO_PLATFORM_ROUTE: expected a new Set');
  const hidden = new Set([
    ...literals(unrouted.arguments[0], 'NO_PLATFORM_ROUTE'),
    ...roleRuledIds(helperText, read),
  ]);
  const routes = literals(
    declared(PLATFORM_ROUTES, read(PLATFORM_ROUTES), 'PLATFORM_ROUTE_OPERATION_IDS'),
    'PLATFORM_ROUTE_OPERATION_IDS',
  );
  // A duty id is published only while the helper publishes the closed approval list.
  const duties = new Set(read(APPROVE_DUTIES).includes('FINANCE_APPROVAL_CAPABILITIES')
    ? literals(declared(ROLE_CATALOGUE, catalogueText, 'FINANCE_APPROVAL_CAPABILITIES'), 'FINANCE_APPROVAL_CAPABILITIES')
    : []);
  // FR-009d: a holder of the role is also answered the pending ids its guard admits.
  const pending = Object.values(admissionsFrom(read(ADMISSIONS)).pending_admissions);
  return Object.fromEntries(roles.properties.map((property) => {
    const role = property.name.getText();
    const ids = literals(unwrap(property.initializer), `ROLE_CAPABILITIES.${role}`);
    const published = role === 'platform_operator'
      ? [...ids.filter((id) => !hidden.has(id)), ...routes]
      : ids.filter((id) => !id.includes(':') || duties.has(id));
    const admitted = pending.filter((row) => row.role === role).map((row) => row.id);
    return [role, [...new Set([...published, ...admitted])].sort()];
  }));
}

/** The role catalogue as it stands: what each role holds. */
export function roleIdsFrom(catalogueText) {
  const roles = declared(ROLE_CATALOGUE, catalogueText, 'ROLE_CAPABILITIES');
  return Object.fromEntries(roles.properties.map((property) => {
    const role = property.name.getText();
    return [role, literals(unwrap(property.initializer), `ROLE_CAPABILITIES.${role}`).sort()];
  }));
}

function literals(node, where) {
  if (!ts.isArrayLiteralExpression(node)) throw new Error(`${where}: expected an array literal`);
  return node.elements.map((element) => {
    if (!ts.isStringLiteral(element)) throw new Error(`${where}: ${element.getText()} is not a string literal`);
    return element.text;
  });
}

/** The name and value of each plain entry of a declared object literal. */
function entries(node, where) {
  if (!ts.isObjectLiteralExpression(node)) throw new Error(`${where}: expected an object literal`);
  return node.properties.map((property) => {
    if (!ts.isPropertyAssignment(property)) throw new Error(`${where}: expected plain entries`);
    return [property.name.getText(), unwrap(property.initializer)];
  });
}

function literal(node, where) {
  if (!ts.isStringLiteral(node)) throw new Error(`${where}: ${node.getText()} is not a string literal`);
  return node.text;
}

/** FR-009d: the pending admissions. */
export function admissionsFrom(admissionsText) {
  const pending = entries(declared(ADMISSIONS, admissionsText, 'PENDING_SCHOOL_ADMISSIONS'), 'PENDING_SCHOOL_ADMISSIONS');
  // FR-009e: the approve duties published for named-approver families.
  const families = entries(declared(ADMISSIONS, admissionsText, 'APPROVER_DUTY_FAMILIES'), 'APPROVER_DUTY_FAMILIES');
  // Feature 09 J010: the ids answered to a school-named signer, by family.
  const signers = entries(declared(ADMISSIONS, admissionsText, 'NAMED_SIGNER_SCREENS'), 'NAMED_SIGNER_SCREENS');
  return {
    named_signers: Object.fromEntries(
      signers.map(([family, row]) => {
        const id = Object.fromEntries(entries(row, family)).id;
        return [family.replace(/^'|'$/g, ''), literal(id, family)];
      }),
    ),
    approver_duties: Object.fromEntries(
      families.map(([family, row]) => {
        const id = Object.fromEntries(entries(row, family)).id;
        if (!id || !ts.isStringLiteral(id)) throw new Error(`${family}: id is not a string literal`);
        return [family, `${id.text}:APPROVE`];
      }),
    ),
    pending_admissions: Object.fromEntries(
      pending.map(([key, row]) => {
        const columns = Object.fromEntries(entries(row, key).map(([name, value]) => [name, literal(value, key)]));
        return [key, { id: columns.id, role: columns.role }];
      }),
    ),
  };
}

/** The closed owner list (feature 41 FR-009d). */
export function ownerOperationIdsFrom(ownerText) {
  return literals(declared(OWNER_OPERATIONS, ownerText, 'TENANT_OWNER_OPERATION_IDS'), 'TENANT_OWNER_OPERATION_IDS');
}

/** The production list the portal binds its owner screens with. */
export function ownerModuleFrom(ownerText) {
  const lines = ownerOperationIdsFrom(ownerText).map((id) => `  '${id}': '${id}',`);
  return [
    '/** Generated by scripts/generate-portal-capability-ids.mjs from the backend. Never edit by hand. */',
    'export const TENANT_OWNER_OPERATIONS = {',
    ...lines,
    '} as const;',
    '',
  ].join('\n');
}

/** The ids of the school capability list: its keys. */
function schoolCapabilityIdsFrom(schoolText) {
  const list = declared(SCHOOL_CATALOGUE, schoolText, 'SCHOOL_CAPABILITIES');
  if (!ts.isObjectLiteralExpression(list)) throw new Error('SCHOOL_CAPABILITIES: expected an object literal');
  return list.properties.map((property) => {
    if (!ts.isPropertyAssignment(property) || ts.isComputedPropertyName(property.name)) {
      throw new Error('SCHOOL_CAPABILITIES: expected plain entries');
    }
    return property.name.text;
  });
}

/**
 * The list ids of the approver table: its values, the linked learner's own id
 * (J081) and the assigned person's own safety page (feature 60 FR-031).
 */
function approverListIdsFrom(approversText) {
  return [
    ...entries(declared(RECORD_APPROVERS, approversText, 'RECORD_SCREEN_APPROVER_LISTS'), 'RECORD_SCREEN_APPROVER_LISTS')
      .map(([family, value]) => literal(value, family)),
    literal(declared(RECORD_APPROVERS, approversText, 'MINE'), 'MINE'),
    literal(declared(RECORD_APPROVERS, approversText, 'MY_SAFETY'), 'MY_SAFETY'),
  ];
}

/** The holder groups of the ids no role, route, admission or owner list declares. */
export function holderIdsFrom(read) {
  const admissions = admissionsFrom(read(ADMISSIONS));
  const declaredElsewhere = new Set([
    ...Object.values(roleIdsFrom(read(ROLE_CATALOGUE))).flat(),
    ...literals(
      declared(PLATFORM_ROUTES, read(PLATFORM_ROUTES), 'PLATFORM_ROUTE_OPERATION_IDS'),
      'PLATFORM_ROUTE_OPERATION_IDS',
    ),
    ...Object.values(admissions.pending_admissions).map((row) => row.id),
    ...Object.values(admissions.approver_duties),
    ...Object.values(admissions.named_signers),
    ...ownerOperationIdsFrom(read(OWNER_OPERATIONS)),
  ]);
  const only = (ids) => [...new Set(ids)].filter((id) => !declaredElsewhere.has(id)).sort();
  return {
    school_grant_holder: only(schoolCapabilityIdsFrom(read(SCHOOL_CATALOGUE))),
    // A person the school has named to sign (feature 09 J010), no role needed.
    school_named_signer: Object.values(admissions.named_signers).sort(),
    school_named_approver: only(approverListIdsFrom(read(RECORD_APPROVERS))),
  };
}

/** The sorted ids the source texts declare. */
export function capabilityIdsFrom(catalogueText, routesText, admissionsText, ownerText, schoolText, approversText) {
  const roles = declared(ROLE_CATALOGUE, catalogueText, 'ROLE_CAPABILITIES');
  if (!ts.isObjectLiteralExpression(roles)) throw new Error('ROLE_CAPABILITIES: expected an object literal');
  const ids = roles.properties.flatMap((property) => {
    if (!ts.isPropertyAssignment(property)) throw new Error('ROLE_CAPABILITIES: expected plain role entries');
    return literals(unwrap(property.initializer), `ROLE_CAPABILITIES.${property.name.getText()}`);
  });
  const routes = declared(PLATFORM_ROUTES, routesText, 'PLATFORM_ROUTE_OPERATION_IDS');
  ids.push(...literals(routes, 'PLATFORM_ROUTE_OPERATION_IDS'));
  const admissions = admissionsFrom(admissionsText);
  ids.push(...Object.values(admissions.pending_admissions).map((row) => row.id));
  ids.push(...ownerOperationIdsFrom(ownerText));
  ids.push(...Object.values(admissions.approver_duties));
  ids.push(...Object.values(admissions.named_signers));
  ids.push(...schoolCapabilityIdsFrom(schoolText), ...approverListIdsFrom(approversText));
  if (ids.length === 0) throw new Error('no capability id found');
  return [...new Set(ids)].sort();
}

function main(mode) {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const sources = [ROLE_CATALOGUE, PLATFORM_ROUTES, ADMISSIONS];
  const text = `${JSON.stringify(
    {
      generated_by: 'scripts/generate-portal-capability-ids.mjs',
      sources: [ROLE_CATALOGUE, PLATFORM_ROUTES, OWNER_OPERATIONS, STAGING_OPERATOR, APPROVE_DUTIES, ADMISSIONS, SCHOOL_CATALOGUE, RECORD_APPROVERS],
      capability_ids: capabilityIdsFrom(
        read(ROLE_CATALOGUE), read(PLATFORM_ROUTES), read(ADMISSIONS), read(OWNER_OPERATIONS),
        read(SCHOOL_CATALOGUE), read(RECORD_APPROVERS),
      ),
      ...admissionsFrom(read(ADMISSIONS)),
      roles: { ...roleIdsFrom(read(ROLE_CATALOGUE)), ...holderIdsFrom(read) },
      staging: { ...stagingIdsFrom(read), ...holderIdsFrom(read) },
    },
    null,
    2,
  )}\n`;
  const outputs = [
    [OUTPUT, text],
    [OWNER_OUTPUT, ownerModuleFrom(read(OWNER_OPERATIONS))],
  ];
  if (mode !== '--write' && mode !== '--check') {
    console.error('usage: generate-portal-capability-ids.mjs --write | --check');
    process.exit(2);
  }
  for (const [file, expected] of outputs) {
    const output = path.join(ROOT, file);
    if (mode === '--write') {
      writeFileSync(output, expected);
      console.log(`wrote ${file}`);
    } else if (readFileSync(output, 'utf8') !== expected) {
      console.error(`${file} is stale: run node scripts/generate-portal-capability-ids.mjs --write`);
      process.exit(1);
    } else {
      console.log(`${file} is fresh`);
    }
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2]);

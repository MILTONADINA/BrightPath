#!/usr/bin/env node
/**
 * Feature 41 FR-009.a: the ids GET /me/capabilities can emit, generated for the
 * portal tests from the backend's two sources of truth. Never edit the JSON by
 * hand.
 *
 *   node scripts/generate-portal-capability-ids.mjs --write   regenerate
 *   node scripts/generate-portal-capability-ids.mjs --check   exit 1 on drift
 *
 * The sources are read with the TypeScript parser. An entry that is not a
 * string literal stops the run: a list that could silently lose ids is refused.
 * The freshness test imports capabilityIdsFrom and gives it the source texts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROLE_CATALOGUE = 'backend/src/auth/role-grants/first-school-role.catalogue.ts';
const PLATFORM_ROUTES = 'backend/src/ux-journeys/platform-operator-operations.helper.ts';
const ADMISSIONS = 'backend/src/auth/role-grants/pending-route-admissions.ts';
const OUTPUT = 'apps/portal/src/tests/support/capability-ids.generated.json';

const ts = createRequire(path.join(ROOT, 'apps/portal/package.json'))('typescript');

/** The expression under Object.freeze(...), `as const` and parentheses. */
function unwrap(node) {
  if (ts.isAsExpression(node) || ts.isParenthesizedExpression(node)) return unwrap(node.expression);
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

/** FR-009d and FR-009e: the pending admissions and the approve duties published. */
export function admissionsFrom(admissionsText) {
  const pending = entries(declared(ADMISSIONS, admissionsText, 'PENDING_SCHOOL_ADMISSIONS'), 'PENDING_SCHOOL_ADMISSIONS');
  const families = entries(declared(ADMISSIONS, admissionsText, 'APPROVER_DUTY_FAMILIES'), 'APPROVER_DUTY_FAMILIES');
  return {
    pending_admissions: Object.fromEntries(
      pending.map(([key, row]) => {
        const columns = Object.fromEntries(entries(row, key).map(([name, value]) => [name, literal(value, key)]));
        return [key, { id: columns.id, role: columns.role }];
      }),
    ),
    approver_duties: Object.fromEntries(
      families.map(([family, row]) => {
        const id = Object.fromEntries(entries(row, family)).id;
        return [family, `${literal(id, family)}:APPROVE`];
      }),
    ),
  };
}

/** The sorted ids the source texts declare. */
export function capabilityIdsFrom(catalogueText, routesText, admissionsText) {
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
  ids.push(...Object.values(admissions.approver_duties));
  if (ids.length === 0) throw new Error('no capability id found');
  return [...new Set(ids)].sort();
}

function main(mode) {
  const read = (file) => readFileSync(path.join(ROOT, file), 'utf8');
  const sources = [ROLE_CATALOGUE, PLATFORM_ROUTES, ADMISSIONS];
  const text = `${JSON.stringify(
    {
      generated_by: 'scripts/generate-portal-capability-ids.mjs',
      sources,
      capability_ids: capabilityIdsFrom(...sources.map(read)),
      ...admissionsFrom(read(ADMISSIONS)),
    },
    null,
    2,
  )}\n`;
  const output = path.join(ROOT, OUTPUT);
  if (mode === '--write') {
    writeFileSync(output, text);
    console.log(`wrote ${OUTPUT}`);
  } else if (mode === '--check') {
    if (readFileSync(output, 'utf8') !== text) {
      console.error(`${OUTPUT} is stale: run node scripts/generate-portal-capability-ids.mjs --write`);
      process.exit(1);
    }
    console.log(`${OUTPUT} is fresh`);
  } else {
    console.error('usage: generate-portal-capability-ids.mjs --write | --check');
    process.exit(2);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2]);

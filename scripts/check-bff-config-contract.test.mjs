import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';

// INV-SEC-035 / AUTH-WEB-AC-009: repository contract checks belong here,
// not in canonical backend Jest's backend-only filesystem.
test('BFF env names match the owner-decision record and backend schema', () => {
  const record = readFileSync(new URL(
    '../docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md', import.meta.url,
  ), 'utf8');
  const source = ts.createSourceFile('bff-config.helper.ts', readFileSync(new URL(
    '../backend/src/auth/bff-config.helper.ts', import.meta.url,
  ), 'utf8'), ts.ScriptTarget.Latest, true);
  const schemaNames = [];
  function visit(node) {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) &&
        node.name.text === 'bffEnvConfig' && node.initializer &&
        ts.isObjectLiteralExpression(node.initializer)) {
      for (const property of node.initializer.properties) {
        if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name)) {
          schemaNames.push(property.name.text);
        }
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  for (const name of [
    'BFF_WEB_SESSION_ENABLED',
    'BFF_SESSION_KEYS',
    'BFF_SESSION_ACTIVE_KEY_ID',
  ]) {
    assert.ok(record.includes(name), `Owner-decision record must name ${name}`);
    assert.ok(schemaNames.includes(name), `Backend schema must register ${name}`);
  }
});

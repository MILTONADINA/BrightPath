import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ts from 'typescript';

/**
 * The specs of the governed record lifecycles (feature 33 FR-016..FR-020) are
 * held to the types they exercise: an assertion that erases a type would let a
 * renamed delegate or capability pass unnoticed.
 */
const SPECS = [
  'common/security-content/governed-fake-db.spec-helper.ts',
  'common/security-content/governed-record.helper.spec.ts',
  'common/security-content/redirect-allowlist-lifecycle.http.spec.ts',
  'common/security-content/redirect-allowlist-lifecycle.service.spec.ts',
  'common/session-custody/security-profile-lifecycle.http.spec.ts',
  'common/session-custody/security-profile-lifecycle.service.spec.ts',
  'security-ops/security-entry-procedures.service.spec.ts',
  'security-ops/security-governance-persistence.repo-contract.test.ts',
  'security-ops/security-governance-projection.spec.ts',
  'security-ops/security-governance.http.spec.ts',
  'security-ops/security-retention-policies.service.spec.ts',
];

const ERASING = new Set([
  ts.SyntaxKind.AnyKeyword,
  ts.SyntaxKind.NeverKeyword,
  ts.SyntaxKind.UnknownKeyword,
]);

/** Also through parentheses, arrays, unions and intersections. */
function erases(type: ts.TypeNode): boolean {
  if (ts.isParenthesizedTypeNode(type)) return erases(type.type);
  if (ts.isArrayTypeNode(type)) return erases(type.elementType);
  if (ts.isUnionTypeNode(type) || ts.isIntersectionTypeNode(type)) {
    return type.types.some(erases);
  }
  return ERASING.has(type.kind);
}

/** One `line: text` entry for each assertion that erases a type. */
function erasures(source: string): string[] {
  const file = ts.createSourceFile('spec.ts', source, ts.ScriptTarget.Latest);
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) &&
      erases(node.type)
    ) {
      const start = node.getStart(file);
      const { line } = file.getLineAndCharacterOfPosition(start);
      found.push(`${line + 1}: ${source.slice(start, node.end)}`);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe('feature 33 governed specs keep their types (F3)', () => {
  it('sees an erasing assertion however it is written', () => {
    const sample = [
      'const a = b as',
      '  never;',
      'const c = <any>d;',
      'const e = f as unknown as G;',
      "const text = 'h as never';",
      'const i = j as (any);',
      'const k = l as any | null;',
      'const m = n as never[];',
    ].join('\n');
    expect(erasures(sample).map((entry) => entry.split(':')[0])).toEqual([
      '1',
      '3',
      '4',
      '6',
      '7',
      '8',
    ]);
  });

  it.each(SPECS)('%s asserts no type away', (spec) => {
    const source = readFileSync(join(__dirname, '../..', spec), 'utf8');
    expect(erasures(source)).toEqual([]);
  });
});

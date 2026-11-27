// INV-VERIFY-024-CLASS: Enumerates every backend controller and asserts each route handler is response-projected.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ts from 'typescript';

/**
 * Feature 53 FR-006 route-wide ratchet (OWNER-API-001 stays open): every
 * controller route handler in backend/src is classified as projected or not.
 * The unprojected count is a shrink-only ceiling and the projected count a
 * grow-only floor, so wiring a route lowers the ceiling and un-wiring one, or
 * adding a new unwired route, fails this test. It proves the ratchet, not that
 * every route is projected yet.
 */
const ROUTE_DECORATORS = new Set([
  'Get',
  'Post',
  'Put',
  'Patch',
  'Delete',
  'All',
]);
const PROJECTION_DECORATORS = new Set([
  'ProjectedResponse',
  'ProjectResponseOnto',
]);
// Shrink-only: lower these when routes are wired, never raise the ceiling.
const UNPROJECTED_ROUTE_CEILING = 3151;
const PROJECTED_ROUTE_FLOOR = 44;

function controllerFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });
}

function decoratorNames(node: ts.Node): string[] {
  return (ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [])
    .map((d) =>
      ts.isCallExpression(d.expression)
        ? d.expression.expression
        : d.expression,
    )
    .filter(ts.isIdentifier)
    .map((id) => id.text);
}

function classify(): { projected: string[]; unprojected: string[] } {
  const projected: string[] = [];
  const unprojected: string[] = [];
  for (const file of controllerFiles(join(__dirname, '..', '..'))) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    const visit = (node: ts.Node): void => {
      if (ts.isClassDeclaration(node)) {
        const classWide = decoratorNames(node).some((n) =>
          PROJECTION_DECORATORS.has(n),
        );
        for (const member of node.members) {
          if (!ts.isMethodDeclaration(member)) continue;
          const names = decoratorNames(member);
          if (!names.some((n) => ROUTE_DECORATORS.has(n))) continue;
          const id = `${file}#${member.name.getText(source)}`;
          const wired =
            classWide || names.some((n) => PROJECTION_DECORATORS.has(n));
          (wired ? projected : unprojected).push(id);
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return { projected, unprojected };
}

describe('FR-006 route-wide projection ratchet', () => {
  const { projected, unprojected } = classify();

  it('BP-BLUEPRINT-0387-001 FR-006 scans real controllers and finds routes of both kinds', () => {
    expect(projected.length + unprojected.length).toBeGreaterThan(100);
    expect(projected.length).toBeGreaterThan(0);
  });

  it('BP-BLUEPRINT-0387-001 FR-006 the unprojected route count never exceeds its shrink-only ceiling', () => {
    expect(unprojected.length).toBeLessThanOrEqual(UNPROJECTED_ROUTE_CEILING);
  });

  it('BP-BLUEPRINT-0387-001 FR-006 the projected route count never falls below its floor', () => {
    expect(projected.length).toBeGreaterThanOrEqual(PROJECTED_ROUTE_FLOOR);
  });
});

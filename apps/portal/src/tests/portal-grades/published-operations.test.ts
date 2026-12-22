/**
 * PG-90-1: every HTTP call a grades wrapper makes is one backend/openapi.json
 * publishes, matched on method and path.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const WRAPPERS = resolve(__dirname, '../../lib/api/grades');
const openapi = JSON.parse(
  readFileSync(resolve(__dirname, '../../../../../backend/openapi.json'), 'utf8'),
) as { paths: Record<string, Record<string, unknown>> };
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

function pathText(node: ts.Expression | undefined): string | null {
  if (!node) return null;
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    return node.templateSpans.reduce((text, span) => `${text}{}${span.literal.text}`, node.head.text);
  }
  return null;
}

/** A literal segment never matches a path parameter, and a variable only matches one. */
function isPublished(method: string, path: string): boolean {
  const wanted = `/api/v1${path.split('?')[0]}`.split('/');
  return Object.entries(openapi.paths).some(([published, operations]) => {
    const segments = published.split('/');
    return method in operations && segments.length === wanted.length &&
      segments.every((segment, i) => (/^\{.+\}$/.test(segment) ? wanted[i] === '{}' : segment === wanted[i]));
  });
}

/** Every `backendApi` use that is not a call to a published operation, as `file:line what`. */
function unpublished(file: string, source: string): { calls: number; problems: string[] } {
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  const problems: string[] = [];
  let calls = 0;
  const report = (node: ts.Node, what: string) =>
    problems.push(`${file}:${tree.getLineAndCharacterOfPosition(node.getStart()).line + 1} ${what}`);
  const visit = (node: ts.Node): void => {
    // No way round the walker: no renamed transport and no second HTTP client.
    if (ts.isImportSpecifier(node) && node.propertyName?.getText() === 'backendApi') {
      report(node, 'backendApi imported under another name');
    }
    // `axios.isAxiosError` only reads an error; anything that sends is refused.
    if (ts.isCallExpression(node) && /^axios(\.(get|post|put|patch|delete|request|create))?$/.test(node.expression.getText())) {
      report(node, 'axios request made');
    }
    if (ts.isImportDeclaration(node) && /\/backendApi['"]$/.test(node.moduleSpecifier.getText()) &&
      (node.importClause?.name || (node.importClause?.namedBindings && ts.isNamespaceImport(node.importClause.namedBindings)))) {
      report(node, 'backendApi module imported as a whole');
    }
    if (ts.isCallExpression(node) && /(^|\.)fetch$/.test(node.expression.getText())) {
      report(node, 'fetch called');
    }
    if (ts.isIdentifier(node) && node.text === 'backendApi' && !ts.isImportSpecifier(node.parent)) {
      const access = node.parent;
      const call = access.parent;
      if (
        ts.isPropertyAccessExpression(access) && access.expression === node &&
        METHODS.includes(access.name.text) && ts.isCallExpression(call) && call.expression === access
      ) {
        calls += 1;
        const method = access.name.text;
        const path = pathText(call.arguments[0]);
        if (path === null) report(call, `${method.toUpperCase()} with a path this test cannot read`);
        else if (!isPublished(method, path)) report(call, `${method.toUpperCase()} ${path}`);
      } else {
        report(node, 'backendApi used other than as a direct method call');
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(tree);
  return { calls, problems };
}

describe('grades wrappers call only published operations (PG-90-1)', () => {
  it('finds no unpublished call in any grades wrapper', () => {
    const files = readdirSync(WRAPPERS, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.ts') && !file.endsWith('.test.ts'));
    const results = files.map((file) => unpublished(file, readFileSync(resolve(WRAPPERS, file), 'utf8')));
    expect(results.flatMap((r) => r.problems)).toEqual([]);
    // A walker that sees no calls would pass forever.
    expect(results.reduce((sum, r) => sum + r.calls, 0)).toBeGreaterThan(40);
  });

  it('flags an added unpublished call by method and path, and stays quiet on a published one', () => {
    const planted = [
      "await backendApi.get('/grades/statistics');",
      'await backendApi.patch(`/grades/transcripts/requests/${id}`, {});',
      "await backendApi.get('/grades/list');",
      "await backendApi.delete('/grades/statistics');",
      'await backendApi.get(somewhere);',
      'const transport = backendApi;',
      "import { backendApi as other } from '../backendApi';",
      "import * as everything from '../backendApi';",
      "axios.get('/api/v1/grades/list'); axios.isAxiosError(error);",
      "await window.fetch('/api/v1/grades/list');",
    ].join('\n');
    expect(unpublished('planted.ts', planted).problems).toEqual([
      'planted.ts:2 PATCH /grades/transcripts/requests/{}',
      'planted.ts:3 GET /grades/list',
      'planted.ts:4 DELETE /grades/statistics',
      'planted.ts:5 GET with a path this test cannot read',
      'planted.ts:6 backendApi used other than as a direct method call',
      'planted.ts:7 backendApi imported under another name',
      'planted.ts:8 backendApi module imported as a whole',
      'planted.ts:9 axios request made',
      'planted.ts:10 fetch called',
    ]);
  });
});

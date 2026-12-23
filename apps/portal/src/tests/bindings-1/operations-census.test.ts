/**
 * PB-15 (INV-AUTHZ-169): every backend call written in the files this branch
 * owns matches the method and path of a generated operation that
 * backend/openapi.json publishes. The paths stay literals: the release-call
 * census (scripts/check-portal-release-calls.mjs) cannot resolve a built one.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { API_OPERATIONS } from '@brightpath/shared/api';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const FILES = [
  'hooks/usePlatformPerformance.ts',
  'hooks/useTvet/competencyAttempts.ts',
  'hooks/useTvet/competencyAwards.ts',
  'lib/api/analytics/risk-and-advanced.ts',
  'lib/api/communication/integrations-and-workflows.ts',
  'lib/api/platform/directory-and-reports.ts',
  'lib/api/sessions/mfa-and-devices.ts',
  'lib/api/tertiary.ts',
  'lib/featureFlags.ts',
  'lib/pdf/pdf-generator/academic.ts',
  'lib/subjects.ts',
];

const VERBS = new Set(['get', 'post', 'put', 'patch', 'delete']);
const spec: { paths: Record<string, Record<string, unknown>> } = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../backend/openapi.json'), 'utf8')
);
const shape = (path: string) => path.replace(/\{[^}]*\}/g, '{}');
const published = new Set(
  Object.values(API_OPERATIONS)
    .filter((operation) => spec.paths[operation.path]?.[operation.method.toLowerCase()])
    .map((operation) => `${operation.method} ${shape(operation.path)}`)
);

/** Literal segments the portal writes where the published path takes a parameter. */
const PARAMETERISED: Record<string, string> = {
  'GET /api/v1/integrations/provider/airtel': 'GET /api/v1/integrations/provider/{}',
  'GET /api/v1/integrations/provider/mtn': 'GET /api/v1/integrations/provider/{}',
};
const resolves = (key: string) => published.has(PARAMETERISED[key] ?? key);

/** The written path with each interpolation as one segment; a trailing query builder is dropped. */
function writtenPath(node: ts.Expression): string | null {
  if (ts.isStringLiteralLike(node)) return node.text.split('?')[0];
  if (!ts.isTemplateExpression(node)) return null;
  const text = node.head.text + node.templateSpans.map((span) => `{}${span.literal.text}`).join('');
  return text.split('?')[0].replace(/(?<!\/)\{\}$/, '');
}

function calls(file: string) {
  const source = ts.createSourceFile(
    file,
    readFileSync(resolve(process.cwd(), 'src', file), 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  const found: Array<{ where: string; verb: string; path: string | null }> = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.expression.getText(source) === 'backendApi'
    ) {
      const verb = node.expression.name.text;
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      found.push({
        where: `${file}:${line}`,
        verb,
        path: VERBS.has(verb) && node.arguments[0] ? writtenPath(node.arguments[0]) : null,
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe('PB-15 no call to a path the backend does not publish', () => {
  const all = FILES.flatMap(calls);

  it('PB-15 resolves every literal verb call to a published method and path', () => {
    const unresolved = all
      .filter((call) => VERBS.has(call.verb))
      .filter(
        (call) =>
          call.path === null || !resolves(`${call.verb.toUpperCase()} /api/v1${shape(call.path)}`)
      )
      .map((call) => `${call.where} ${call.verb.toUpperCase()} ${call.path}`);
    expect(unresolved).toEqual([]);
    expect(all.length).toBeGreaterThan(50);
  });

  it('PB-15 allows the generated-operation request form in the flag reader only', () => {
    expect(
      all
        .filter((call) => !VERBS.has(call.verb))
        .map((call) => `${call.where.split(':')[0]} ${call.verb}`)
    ).toEqual(['lib/featureFlags.ts request']);
  });
});

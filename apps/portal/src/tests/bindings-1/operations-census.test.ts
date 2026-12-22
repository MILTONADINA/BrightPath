/**
 * PB-15 (INV-AUTHZ-169): every backend call written in the files this branch
 * owns takes its path from a generated operation that backend/openapi.json
 * publishes, with that operation's method and parameter count.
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
/** The two readers that derive the path inline from a named operation constant. */
const INLINE = [
  'hooks/usePlatformPerformance.ts get operation.path',
  'lib/featureFlags.ts request',
];

const VERBS = new Set(['get', 'post', 'put', 'patch', 'delete']);
const spec: { paths: Record<string, Record<string, unknown>> } = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../backend/openapi.json'), 'utf8')
);
const generated: Record<string, { method: string; path: string }> = API_OPERATIONS;

function calls(file: string) {
  const source = ts.createSourceFile(
    file,
    readFileSync(resolve(process.cwd(), 'src', file), 'utf8'),
    ts.ScriptTarget.Latest,
    true
  );
  const found: Array<{ where: string; problem: string | null; inline: string | null }> = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.expression.getText(source) === 'backendApi'
    ) {
      const verb = node.expression.name.text;
      const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
      const where = `${file}:${line} ${verb.toUpperCase()}`;
      const path = node.arguments[0];
      if (verb === 'request') {
        found.push({ where, problem: null, inline: `${file} request` });
      } else if (path.getText(source).startsWith('operation.path')) {
        found.push({ where, problem: null, inline: `${file} ${verb} operation.path` });
      } else {
        found.push({ where, problem: judge(verb, path, source), inline: null });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** Why a path argument is not a sound at('<operation id>', ...segments) call, or null. */
function judge(verb: string, node: ts.Expression, source: ts.SourceFile): string | null {
  if (!VERBS.has(verb)) return 'unknown transport method';
  if (!ts.isCallExpression(node) || node.expression.getText(source) !== 'at') {
    return `hand-written path ${node.getText(source)}`;
  }
  const [id, ...segments] = node.arguments;
  if (!id || !ts.isStringLiteralLike(id)) return 'operation id is not a literal';
  const operation = generated[id.text];
  if (!operation) return `no generated operation ${id.text}`;
  if (operation.method !== verb.toUpperCase()) return `${id.text} is ${operation.method}`;
  if (!spec.paths[operation.path]?.[verb]) return `${operation.path} is not published`;
  const wanted = operation.path.match(/\{[^}]+\}/g)?.length ?? 0;
  return wanted === segments.length ? null : `${id.text} takes ${wanted} path segments`;
}

describe('PB-15 every call takes a published generated operation path', () => {
  const all = FILES.flatMap(calls);

  it('PB-15 writes no path by hand and names a matching published operation', () => {
    expect(
      all.filter((call) => call.problem).map((call) => `${call.where}: ${call.problem}`)
    ).toEqual([]);
    expect(all.length).toBeGreaterThan(70);
  });

  it('PB-15 allows the inline generated form in the flag and database-size readers only', () => {
    expect(all.flatMap((call) => call.inline ?? [])).toEqual(INLINE);
  });
});

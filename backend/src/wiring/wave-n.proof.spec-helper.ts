import * as ts from 'typescript';
import { runInNewContext } from 'node:vm';

/**
 * Evaluates a catalogue source the way scripts/check-release-catalogue.mjs
 * evaluates catalogue entries: types are erased, and any module the code still
 * asks for at run time is refused. Returns what the source exports.
 */
export function evaluateWithoutRuntimeImports(
  source: string,
): Record<string, unknown> {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  });
  const module: { exports: Record<string, unknown> } = { exports: {} };
  runInNewContext(
    outputText,
    {
      module,
      exports: module.exports,
      require: (name: string) => {
        throw new Error(`runtime import refused: ${name}`);
      },
    },
    { timeout: 5_000 },
  );
  return module.exports;
}

const isRunner = (node: ts.Expression): boolean =>
  ts.isIdentifier(node) && (node.text === 'it' || node.text === 'test');

/** `it(...)`, `test(...)` and `it.each(table)(...)`; skipped forms declare none. */
function declaresATest(call: ts.CallExpression): boolean {
  const callee = call.expression;
  if (isRunner(callee)) return true;
  return (
    ts.isCallExpression(callee) &&
    ts.isPropertyAccessExpression(callee.expression) &&
    callee.expression.name.text === 'each' &&
    isRunner(callee.expression.expression)
  );
}

/** The titles of the tests a spec source declares; comments and data are not. */
export function declaredTestTitles(source: string): ReadonlySet<string> {
  const titles = new Set<string>();
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && declaresATest(node)) {
      const [title] = node.arguments;
      if (title && ts.isStringLiteralLike(title)) titles.add(title.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('spec.ts', source, ts.ScriptTarget.Latest));
  return titles;
}

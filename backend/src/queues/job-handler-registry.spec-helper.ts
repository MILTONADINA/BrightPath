import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import ts from 'typescript';

function decoratorCall(
  node: ts.Node,
  name: string,
): ts.CallExpression | undefined {
  if (!ts.canHaveDecorators(node)) return undefined;
  for (const decorator of ts.getDecorators(node) ?? []) {
    const call = decorator.expression;
    if (
      ts.isCallExpression(call) &&
      ts.isIdentifier(call.expression) &&
      call.expression.text === name
    )
      return call;
  }
  return undefined;
}

function routePart(call: ts.CallExpression): string {
  if (call.arguments.length === 0) return '';
  const value = call.arguments[0];
  if (!ts.isStringLiteral(value))
    throw new Error('Unreviewed dynamic cron route');
  return value.text;
}

/** Structural census only; behaviour is proved separately by the dispatch/SQL tests.
 * Include activation-only cron controllers, not just vercel.json schedules.
 */
export function cronGuardedRoutes(root: string): string[] {
  const routes: string[] = [];
  const walk = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) {
        walk(path);
        continue;
      }
      if (
        !entry.name.endsWith('.ts') ||
        /\.(?:spec|test|spec-helper)\.ts$/.test(entry.name)
      )
        continue;
      const source = ts.createSourceFile(
        path,
        readFileSync(path, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const node of source.statements) {
        if (!ts.isClassDeclaration(node)) continue;
        const controller = decoratorCall(node, 'Controller');
        const guards = decoratorCall(node, 'UseGuards');
        if (
          !controller ||
          !guards?.arguments.some(
            (guard) =>
              ts.isIdentifier(guard) && guard.text === 'CronSecretGuard',
          )
        )
          continue;
        for (const method of node.members) {
          for (const verb of ['Get', 'Post']) {
            const route = decoratorCall(method, verb);
            if (route)
              routes.push(
                `${verb.toUpperCase()} /${[routePart(controller), routePart(route)].filter(Boolean).join('/')}`,
              );
          }
        }
      }
    }
  };
  walk(root);
  return routes.sort();
}

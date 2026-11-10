import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts = require('typescript');
import { apiAuthorityOperationKey } from './api-authority-inventory.builder';

/**
 * Derives route keys from the NestJS controller graph (no handwritten list) so
 * the inventory can report a swagger/controller mismatch. Only literal
 * @Controller()/@Get() style arguments are understood; anything else is
 * returned in `unsupported` instead of being guessed.
 */

const VERBS: Record<string, string> = {
  Get: 'get',
  Post: 'post',
  Put: 'put',
  Patch: 'patch',
  Delete: 'delete',
  Options: 'options',
  Head: 'head',
};

export interface ApiAuthorityControllerScan {
  routeKeys: string[];
  unsupported: string[];
}

function sourceFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFiles(target));
    else if (
      target.endsWith('.controller.ts') &&
      !target.endsWith('.spec.ts')
    ) {
      files.push(target);
    }
  }
  return files;
}

function literalPath(
  call: ts.CallExpression,
): { path: string } | { unsupported: true } {
  const [arg] = call.arguments;
  if (arg === undefined) return { path: '' };
  if (ts.isStringLiteralLike(arg)) return { path: arg.text };
  return { unsupported: true };
}

const joinPath = (...parts: string[]): string =>
  '/' +
  parts
    .join('/')
    .split('/')
    .filter(Boolean)
    .map((segment) => segment.replace(/^:(\w+)$/, '{$1}'))
    .join('/');

function decorator(node: ts.Node, name: string): ts.CallExpression | undefined {
  const decorators = ts.canHaveDecorators(node)
    ? (ts.getDecorators(node) ?? [])
    : [];
  for (const item of decorators) {
    const expression = item.expression;
    if (
      ts.isCallExpression(expression) &&
      ts.isIdentifier(expression.expression) &&
      expression.expression.text === name
    ) {
      return expression;
    }
  }
  return undefined;
}

export function scanApiAuthorityControllerRoutes(
  srcRoot: string,
  globalPrefix = '/api/v1',
): ApiAuthorityControllerScan {
  const routeKeys = new Set<string>();
  const unsupported: string[] = [];
  for (const file of sourceFiles(srcRoot)) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );
    for (const statement of source.statements) {
      if (!ts.isClassDeclaration(statement)) continue;
      const controller = decorator(statement, 'Controller');
      if (!controller) continue;
      const prefix = literalPath(controller);
      if ('unsupported' in prefix) {
        unsupported.push(`${file}:${statement.name?.text ?? 'class'}`);
        continue;
      }
      for (const member of statement.members) {
        for (const [name, method] of Object.entries(VERBS)) {
          const call = decorator(member, name);
          if (!call) continue;
          const route = literalPath(call);
          if ('unsupported' in route) {
            unsupported.push(`${file}:${name}`);
            continue;
          }
          routeKeys.add(
            apiAuthorityOperationKey(
              method,
              joinPath(globalPrefix, prefix.path, route.path),
            ),
          );
        }
      }
    }
  }
  return { routeKeys: [...routeKeys].sort(), unsupported: unsupported.sort() };
}

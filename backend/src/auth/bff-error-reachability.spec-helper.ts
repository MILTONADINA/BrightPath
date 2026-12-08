import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { ErrorCode } from '../common/errors/error-codes';

export const sourceRoot = resolve(__dirname, '..');

export function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((item) => {
    const path = join(dir, item.name);
    return item.isDirectory()
      ? sourceFiles(path)
      : /\.ts$/.test(path) && !/\.(spec|test|spec-helper)\./.test(path)
        ? [path]
        : [];
  });
}

/**
 * BFF-owned auth/ceremony sources plus their shared intake/validation guards.
 * Traverse dependencies by referenced symbols, not by whole import files: a
 * pure helper imported by a policy does not make its other exports reachable.
 */
export function bffErrorSources(): Map<string, string> {
  const roots = sourceFiles(join(sourceRoot, 'auth')).filter((path) =>
    /@BffRoute\(/.test(readFileSync(path, 'utf8')),
  );
  roots.push(join(sourceRoot, 'auth/bff-web-session.runtime.ts'));
  roots.push(join(sourceRoot, 'auth/web-ceremonies/web-ceremonies.runtime.ts'));
  roots.push(join(sourceRoot, 'app-setup.ts'));
  // Resolve global provider classes from their imports, not the feature modules.
  const module = readFileSync(join(sourceRoot, 'app.module.ts'), 'utf8');
  const providers = [
    ...module.matchAll(/provide: APP_(?:GUARD|INTERCEPTOR), useClass: (\w+)/g),
  ];
  for (const [, name] of providers) {
    const imports = [
      ...module.matchAll(/import\s*\{([^}]+)\}\s*from\s*'([^']+)'/g),
    ];
    const binding = imports.find(([, names]) =>
      new RegExp(`\\b${name}\\b`).test(names),
    );
    if (!binding) throw new Error(`Unresolved global provider ${name}`);
    roots.push(resolve(sourceRoot, `${binding[2]}.ts`));
  }
  // Concrete DI implementations injected behind tokens/interfaces on these paths.
  roots.push(join(sourceRoot, 'cache/postgres-throttler.storage.ts'));
  const program = ts.createProgram(roots, {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    experimentalDecorators: true,
    skipLibCheck: true,
    noEmit: true,
  });
  const checker = program.getTypeChecker();
  const visited = new Set<ts.Node>();
  const spans = new Map<string, Set<ts.Node>>();
  function visit(node: ts.Node): void {
    // Constructor types are Nest DI edges as well as compile-time annotations.
    if (visited.has(node)) return;
    visited.add(node);
    const file = node.getSourceFile();
    if (
      !file.fileName.startsWith(sourceRoot + '/') ||
      /\.module\.ts$/.test(file.fileName)
    )
      return;
    if (
      /common\/errors\/(error-codes|error-contract[^/]*|error-user-keys)\.ts$/.test(
        file.fileName,
      )
    )
      return;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    // Membership sets compare incoming codes; they do not emit those errors.
    if (ts.isNewExpression(node) && node.expression.getText(file) === 'Set')
      return;
    if (!spans.has(file.fileName)) spans.set(file.fileName, new Set());
    if (
      ts.isPropertyAccessExpression(node) &&
      node.expression.getText(file) === 'ErrorCode'
    ) {
      const nodes = spans.get(file.fileName) ?? new Set<ts.Node>();
      nodes.add(node);
      spans.set(file.fileName, nodes);
    }
    if (ts.isIdentifier(node)) {
      let symbol = checker.getSymbolAtLocation(node);
      if (symbol && symbol.flags & ts.SymbolFlags.Alias)
        symbol = checker.getAliasedSymbol(symbol);
      for (const declaration of symbol?.declarations ?? []) {
        if (!ts.isImportSpecifier(declaration)) visit(declaration);
      }
    }
    ts.forEachChild(node, visit);
  }
  for (const path of roots) {
    const file = program.getSourceFile(path);
    if (!file) throw new Error(`Unresolved BFF root ${path}`);
    visit(file);
  }
  // Keep original locations while excluding source outside visited symbols.
  return new Map(
    [...spans].map(([path, nodes]) => {
      const text = readFileSync(path, 'utf8');
      const chars: string[] = text
        .split('')
        .map((char) => (char === '\n' ? '\n' : ' '));
      for (const node of nodes) {
        for (let i = node.getStart(); i < node.end; i++) chars[i] = text[i];
      }
      return [path, chars.join('')];
    }),
  );
}

export function referencedErrorCodes(
  sources: Map<string, string>,
): Map<string, string[]> {
  const codes = new Map<string, string[]>();
  for (const [path, text] of sources) {
    const source = ts.createSourceFile(
      path,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node: ts.Node): void {
      if (
        ts.isPropertyAccessExpression(node) &&
        node.expression.getText(source) === 'ErrorCode'
      ) {
        const code = Object.entries(ErrorCode).find(
          ([name]) => name === node.name.text,
        )?.[1];
        if (!code) throw new Error(`Unknown ErrorCode ${node.name.text}`);
        const line =
          source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
        codes.set(code, [
          ...(codes.get(code) ?? []),
          `${relative(sourceRoot, path)}:${line}`,
        ]);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return codes;
}

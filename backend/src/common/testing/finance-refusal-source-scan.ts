/** AST analyser for the finance refusal contract corpus; no application effects. */
import * as ts from 'typescript';
import { ErrorCode } from '../errors/error-codes';

/** The text of each `new ForbiddenException(...)` argument list. */
export function throwArguments(text: string): string[] {
  const source = ts.createSourceFile(
    'finance.ts',
    text,
    ts.ScriptTarget.Latest,
    true,
  );
  const names = new Set(['ForbiddenException']);
  const namespaces = new Set<string>();
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== '@nestjs/common'
    )
      continue;
    const bindings = statement.importClause?.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings))
      namespaces.add(bindings.name.text);
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        if (
          (element.propertyName ?? element.name).text === 'ForbiddenException'
        ) {
          names.add(element.name.text);
        }
      }
    }
  }
  const found: string[] = [];
  function visit(node: ts.Node): void {
    if (ts.isNewExpression(node)) {
      const ctor = node.expression;
      if (
        (ts.isIdentifier(ctor) && names.has(ctor.text)) ||
        (ts.isPropertyAccessExpression(ctor) &&
          ts.isIdentifier(ctor.expression) &&
          namespaces.has(ctor.expression.text) &&
          ctor.name.text === 'ForbiddenException')
      ) {
        found.push(node.arguments?.[0]?.getText(source) ?? '');
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return found;
}

export function codeOf(argument: string): string | null {
  const source = ts.createSourceFile(
    'code.ts',
    `const body = ${argument};`,
    ts.ScriptTarget.Latest,
    true,
  );
  const statement = source.statements[0];
  if (!statement || !ts.isVariableStatement(statement)) return null;
  const body = statement.declarationList.declarations[0]?.initializer;
  if (!body || !ts.isObjectLiteralExpression(body)) return null;
  const property = body.properties.find(
    (p) =>
      ts.isPropertyAssignment(p) &&
      p.name.getText(source).replace(/['"]/g, '') === 'code',
  );
  if (!property || !ts.isPropertyAssignment(property)) return null;
  const value = property.initializer;
  if (ts.isStringLiteral(value)) return value.text;
  if (
    ts.isPropertyAccessExpression(value) &&
    ts.isIdentifier(value.expression) &&
    value.expression.text === 'ErrorCode'
  ) {
    return ErrorCode[value.name.text as keyof typeof ErrorCode] ?? null;
  }
  return null;
}

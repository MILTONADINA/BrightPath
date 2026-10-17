import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import ts = require('typescript');

// INV-VERIFY-024-CLASS: Enumerates every production DTO nullable-string property for one OpenAPI fidelity rule.

interface NullableStringProperty {
  location: string;
  decorator: string;
  options: string;
}

const SRC_ROOT = resolve(__dirname);

function sourceFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(target);
    return target.endsWith('.ts') && !target.endsWith('.spec.ts')
      ? [target]
      : [];
  });
}

function nullableStringProperties(): NullableStringProperty[] {
  const rows: NullableStringProperty[] = [];
  for (const file of sourceFiles(SRC_ROOT)) {
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    );

    const visit = (node: ts.Node): void => {
      if (
        ts.isPropertyDeclaration(node) &&
        node.type &&
        ts.isUnionTypeNode(node.type)
      ) {
        const containsString = node.type.types.some(
          (type) => type.kind === ts.SyntaxKind.StringKeyword,
        );
        const containsNull = node.type.types.some(
          (type) =>
            ts.isLiteralTypeNode(type) &&
            type.literal.kind === ts.SyntaxKind.NullKeyword,
        );
        if (containsString && containsNull) {
          for (const decorator of ts.getDecorators(node) ?? []) {
            if (!ts.isCallExpression(decorator.expression)) continue;
            const callee = decorator.expression.expression;
            if (!ts.isIdentifier(callee)) continue;
            if (!['ApiProperty', 'ApiPropertyOptional'].includes(callee.text))
              continue;
            const position = source.getLineAndCharacterOfPosition(
              node.getStart(source),
            );
            rows.push({
              location: `${relative(SRC_ROOT, file)}:${position.line + 1}:${node.name.getText(source)}`,
              decorator: callee.text,
              options: decorator.expression.arguments[0]?.getText(source) ?? '',
            });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return rows;
}

describe('OpenAPI nullable-string fidelity', () => {
  const rows = nullableStringProperties();

  it('scans a non-vacuous nullable-string response and request surface', () => {
    expect(rows.length).toBeGreaterThanOrEqual(45);
  });

  it('publishes nullable TypeScript strings as nullable OpenAPI strings', () => {
    const invalid = rows.filter(
      ({ options }) =>
        !/\btype\s*:\s*(?:\(\s*\)\s*=>\s*)?String\b/.test(options) ||
        !/\bnullable\s*:\s*true\b/.test(options),
    );

    expect(invalid).toEqual([]);
  });
});

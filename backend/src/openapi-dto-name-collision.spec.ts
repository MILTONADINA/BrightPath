import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';

type DtoDeclaration = {
  file: string;
  shape: string;
};

function sourceFiles(directory: string): string[] {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name);
    if (entry.isDirectory()) return sourceFiles(target);
    if (!entry.name.endsWith('.ts') || entry.name.endsWith('.spec.ts'))
      return [];
    return [target];
  });
}

function isExportedDto(
  node: ts.Node,
): node is ts.ClassDeclaration & { name: ts.Identifier } {
  return (
    ts.isClassDeclaration(node) &&
    node.name?.text.endsWith('Dto') === true &&
    node.modifiers?.some(
      (modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword,
    ) === true
  );
}

function declarationShape(
  node: ts.ClassDeclaration & { name: ts.Identifier },
  source: ts.SourceFile,
): string {
  // Include decorators, property optionality/types, and mapped-type heritage:
  // all can change the body Swagger publishes even when field names coincide.
  return node
    .getText(source)
    .replace(node.name.text, '<DtoName>')
    .replace(/\s+/g, ' ')
    .trim();
}

describe('OpenAPI DTO component names', () => {
  it('does not reuse one exported class name for distinct request shapes', () => {
    const declarations = new Map<string, DtoDeclaration[]>();
    const files = sourceFiles(__dirname);
    expect(files.length).toBeGreaterThan(1000);

    for (const file of files) {
      const source = ts.createSourceFile(
        file,
        fs.readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
      );
      for (const node of source.statements) {
        if (!isExportedDto(node)) continue;
        const entries = declarations.get(node.name.text) ?? [];
        entries.push({
          file: path.relative(__dirname, file),
          shape: declarationShape(node, source),
        });
        declarations.set(node.name.text, entries);
      }
    }

    const collisions = [...declarations]
      .filter(
        ([, entries]) =>
          entries.length > 1 &&
          new Set(entries.map(({ shape }) => shape)).size > 1,
      )
      .map(
        ([name, entries]) =>
          `${name}: ${entries.map(({ file }) => file).join(', ')}`,
      )
      .sort();

    expect(declarations.size).toBeGreaterThan(100);
    expect(declarations.has('CreateStaffDto')).toBe(true);

    // Swagger keys components.schemas by class.name. A collision made unrelated
    // routes advertise whichever request body won traversal, corrupting clients
    // generated from openapi.json (including the Dart SDK).
    expect(collisions).toEqual([]);
  });
});

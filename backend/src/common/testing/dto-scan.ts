import { readdirSync, readFileSync } from 'fs';
import { join, relative } from 'path';
import ts = require('typescript');

/**
 * Spec-support AST scan of every request/response DTO class under src. It
 * records, per class property, the class-validator decorators applied, so the
 * feature-53 invariants (FR-003 bounds, FR-004 authority fields) can be proven
 * over 100 percent of DTO classes rather than a sample.
 */
export interface DtoProperty {
  /** Stable identity: `relative/path.ts::Class.property`. */
  id: string;
  file: string;
  className: string;
  property: string;
  /** Decorators imported from class-validator and applied to the property. */
  validators: ReadonlySet<string>;
}

function sourceFilesUnder(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const target = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...sourceFilesUnder(target));
    else if (
      target.endsWith('.ts') &&
      !target.endsWith('.d.ts') &&
      !target.endsWith('.spec.ts') &&
      !target.endsWith('.spec-helper.ts') &&
      !target.includes(`${join('common', 'testing')}`)
    ) {
      files.push(target);
    }
  }
  return files;
}

function classValidatorImports(source: ts.SourceFile): Set<string> {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (
      ts.isImportDeclaration(statement) &&
      ts.isStringLiteral(statement.moduleSpecifier) &&
      statement.moduleSpecifier.text === 'class-validator' &&
      statement.importClause?.namedBindings &&
      ts.isNamedImports(statement.importClause.namedBindings)
    ) {
      for (const element of statement.importClause.namedBindings.elements) {
        names.add((element.propertyName ?? element.name).text);
      }
    }
  }
  return names;
}

function decoratorName(decorator: ts.Decorator): string | undefined {
  const expression = decorator.expression;
  const callee = ts.isCallExpression(expression)
    ? expression.expression
    : expression;
  return ts.isIdentifier(callee) ? callee.text : undefined;
}

export function scanDtoProperties(srcRoot: string): DtoProperty[] {
  const out: DtoProperty[] = [];
  for (const file of sourceFilesUnder(srcRoot)) {
    const text = readFileSync(file, 'utf8');
    if (!text.includes('class-validator')) continue;
    const source = ts.createSourceFile(
      file,
      text,
      ts.ScriptTarget.Latest,
      true,
    );
    const imported = classValidatorImports(source);
    const rel = relative(srcRoot, file);
    const visit = (node: ts.Node): void => {
      if (ts.isClassDeclaration(node) && node.name) {
        for (const member of node.members) {
          if (!ts.isPropertyDeclaration(member)) continue;
          if (!ts.isIdentifier(member.name) && !ts.isStringLiteral(member.name))
            continue;
          const validators = new Set<string>();
          for (const decorator of ts.canHaveDecorators(member)
            ? (ts.getDecorators(member) ?? [])
            : []) {
            const name = decoratorName(decorator);
            if (name && imported.has(name)) validators.add(name);
          }
          if (validators.size === 0) continue;
          out.push({
            id: `${rel}::${node.name.text}.${member.name.text}`,
            file: rel,
            className: node.name.text,
            property: member.name.text,
            validators,
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return out.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

const STRING_BOUNDS = [
  'MaxLength',
  'Length',
  'IsUUID',
  'IsIn',
  'IsEnum',
  'Matches',
  'IsISO8601',
  'IsDateString',
  'IsEmail',
  'IsUrl',
  'IsMobilePhone',
  'IsPhoneNumber',
  'IsISO4217CurrencyCode',
  'IsHexColor',
  'IsJWT',
  'IsBase64',
  'IsMimeType',
  'IsTimeZone',
  'IsLocale',
  'IsHexadecimal',
  'IsAlpha',
  'IsAlphanumeric',
  'IsISO31661Alpha2',
  'IsIP',
];

export type BoundKind =
  'array-unbounded' | 'string-unbounded' | 'integer-unbounded';

/** The unbounded-input classes of FR-003 a property exhibits. */
export function unboundedKinds(property: DtoProperty): BoundKind[] {
  const v = property.validators;
  const kinds: BoundKind[] = [];
  const isArray =
    v.has('IsArray') || v.has('ArrayMinSize') || v.has('ArrayNotEmpty');
  if (isArray && !v.has('ArrayMaxSize')) kinds.push('array-unbounded');
  if (v.has('IsString') && !isArray && !STRING_BOUNDS.some((n) => v.has(n))) {
    kinds.push('string-unbounded');
  }
  if (
    v.has('IsInt') &&
    !isArray &&
    !(v.has('Min') && v.has('Max')) &&
    !v.has('IsIn') &&
    !v.has('IsEnum')
  ) {
    kinds.push('integer-unbounded');
  }
  return kinds;
}

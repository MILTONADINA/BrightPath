/**
 * Feature 41 FR-009.a: the portal asks the capability projection only for ids
 * the projection can emit. Every place that asks is enumerated from the source
 * with the TypeScript parser. An id that reaches an ask through a parameter or
 * a prop must be listed below, with the ask that covers its callers; anything
 * the census cannot read fails it.
 */
// INV-VERIFY-024-CLASS: Enumerates every portal product file for one rule about projection ids.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { EMITTABLE_CAPABILITY_IDS } from '../support/capability-stand-in';

const SRC = path.resolve(__dirname, '../..');

/** Calls whose argument at this index is an operation id. */
const ASKING_CALLS: Record<string, number> = { useIsOperationAdmitted: 0, projectionAdmits: 1 };
/** JSX props that carry an operation id to an ask, by component. */
const ASKING_PROPS: Record<string, string> = {
  VersionTransitionAction: 'operation',
  CorrectWithReason: 'correctionOperationId',
  AttendanceMarkCorrection: 'operationId',
  AttendanceCommittedMarks: 'operationId',
  CommittedMarkRow: 'operationId',
  InKindAcceptanceCorrection: 'operationId',
};
/** The route to operation table: every value is asked for. */
const BINDING_TABLE = 'NAV_OPERATION_BINDINGS';
/** Folders that build navigation entries: an entry's own `operationId` is asked for. */
const NAV_ITEM_FOLDERS = ['hooks/useRoleNavigation/', 'components/navigation/'];
/** The one function that picks an entry's id: its own `operationId`, else the table. */
const ENTRY_ID_READER = 'operationIdOf';

/** Asks whose id arrives from a caller, and what covers that caller. */
const PASSED_THROUGH: Record<string, string> = {
  'components/corrections/CorrectWithReason.tsx props.correctionOperationId': 'CorrectWithReason props',
  'components/navigation/capability-projection/filterNavigation.ts operationIdOf()': 'the table and entry ids',
  'components/navigation/capability-projection/grantRouting.ts operationId': BINDING_TABLE,
  'components/navigation/capability-projection/useCapabilityProjection.ts operationId': 'useIsOperationAdmitted calls',
  'pages/academic/versions/VersionTransitionAction.tsx props.operation': 'VersionTransitionAction props',
  'pages/admin/role-grants/grant-access.ts operation': 'projectionAdmits calls',
  'pages/alumni/correction/InKindAcceptanceCorrection.tsx props.operationId': 'InKindAcceptanceCorrection props',
  'pages/attendance/correction/AttendanceCommittedMarks.tsx props.operationId': 'AttendanceCommittedMarks props',
  'pages/attendance/correction/AttendanceMarkCorrection.tsx props.operationId': 'AttendanceMarkCorrection props',
};

interface Read { ids: string[]; passed: string[]; unread: string[] }
const nothing = (): Read => ({ ids: [], passed: [], unread: [] });
const join = (a: Read, b: Read): Read => ({
  ids: [...a.ids, ...b.ids], passed: [...a.passed, ...b.passed], unread: [...a.unread, ...b.unread],
});

const parsed = new Map<string, ts.SourceFile>();
function source(file: string): ts.SourceFile {
  let found = parsed.get(file);
  if (!found) {
    found = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    parsed.set(file, found);
  }
  return found;
}

const productFiles = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/\.(test|spec|d)\.tsx?$/.test(file) && !/(^|\/)(tests|__tests__)\//.test(file))
  .map((file) => path.join(SRC, file));

function moduleFile(from: string, specifier: string): string | null {
  const base = specifier.startsWith('@/') ? path.join(SRC, specifier.slice(2))
    : specifier.startsWith('.') ? path.resolve(path.dirname(from), specifier) : null;
  if (!base) return null;
  return ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => base + end).find(existsSync) ?? null;
}

const bindsName = (name: ts.BindingName, wanted: string): boolean =>
  ts.isIdentifier(name)
    ? name.text === wanted
    : name.elements.some((element) => ts.isBindingElement(element) && bindsName(element.name, wanted));

/** What `name` holds where `at` uses it: a constant's value, or a value passed in. */
function lookUp(name: string, at: ts.Node, file: string, seen: Set<string>): Read {
  for (let scope: ts.Node | undefined = at.parent; scope; scope = scope.parent) {
    if (ts.isFunctionLike(scope) && scope.parameters.some((parameter) => bindsName(parameter.name, name))) {
      return { ...nothing(), passed: [name] };
    }
    if (ts.isForOfStatement(scope) && ts.isVariableDeclarationList(scope.initializer)
      && scope.initializer.declarations.some((declaration) => bindsName(declaration.name, name))) {
      return { ...nothing(), passed: [name] };
    }
    if (!ts.isBlock(scope) && !ts.isSourceFile(scope)) continue;
    for (const statement of scope.statements) {
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (!bindsName(declaration.name, name)) continue;
          if (!ts.isIdentifier(declaration.name)) return { ...nothing(), passed: [name] };
          return declaration.initializer ? read(declaration.initializer, file, seen) : { ...nothing(), unread: [name] };
        }
      }
      if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
        const bindings = statement.importClause?.namedBindings;
        if (!bindings || !ts.isNamedImports(bindings)) continue;
        const imported = bindings.elements.find((element) => element.name.text === name);
        if (!imported) continue;
        const target = moduleFile(file, statement.moduleSpecifier.text);
        return target ? exported((imported.propertyName ?? imported.name).text, target, seen) : { ...nothing(), unread: [name] };
      }
    }
  }
  return { ...nothing(), unread: [name] };
}

function exported(name: string, file: string, seen: Set<string>): Read {
  if (seen.has(`${file} ${name}`)) return { ...nothing(), unread: [name] };
  seen.add(`${file} ${name}`);
  for (const statement of source(file).statements) {
    if (ts.isVariableStatement(statement)) {
      const declaration = statement.declarationList.declarations.find((d) => d.name.getText() === name);
      if (declaration?.initializer) return read(declaration.initializer, file, seen);
    }
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)
      && statement.exportClause && ts.isNamedExports(statement.exportClause)
      && statement.exportClause.elements.some((element) => element.name.text === name)) {
      const target = moduleFile(file, statement.moduleSpecifier.text);
      if (target) return exported(name, target, seen);
    }
  }
  return { ...nothing(), unread: [name] };
}

/** The ids an expression can hold. */
function read(node: ts.Expression, file: string, seen = new Set<string>()): Read {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return { ...nothing(), ids: [node.text] };
  if (node.kind === ts.SyntaxKind.NullKeyword || node.getText() === 'undefined') return nothing();
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node)
    || ts.isSatisfiesExpression(node)) return read(node.expression, file, seen);
  if (ts.isConditionalExpression(node)) return join(read(node.whenTrue, file, seen), read(node.whenFalse, file, seen));
  if (ts.isBinaryExpression(node)) return join(read(node.left, file, seen), read(node.right, file, seen));
  if (ts.isElementAccessExpression(node)) {
    // A look-up in the binding table is covered by reading the table itself.
    return node.expression.getText() === BINDING_TABLE ? nothing() : { ...nothing(), passed: [node.getText()] };
  }
  if (ts.isPropertyAccessExpression(node)) return { ...nothing(), passed: [node.getText()] };
  if (ts.isIdentifier(node)) return lookUp(node.text, node, file, seen);
  if (ts.isCallExpression(node) && node.expression.getText() === ENTRY_ID_READER) {
    return { ...nothing(), passed: [`${ENTRY_ID_READER}()`] };
  }
  return { ...nothing(), unread: [node.getText()] };
}

/** The expression a node asks the projection about, if it asks. */
function asked(node: ts.Node, relative: string): ts.Expression[] {
  if (ts.isPropertyAssignment(node) && node.name.getText() === 'operationId'
    && NAV_ITEM_FOLDERS.some((folder) => relative.startsWith(folder))) return [node.initializer];
  if (ts.isCallExpression(node)) {
    const callee = node.expression;
    if (ts.isIdentifier(callee) && callee.text in ASKING_CALLS) return [node.arguments[ASKING_CALLS[callee.text]]];
    if (ts.isPropertyAccessExpression(callee) && callee.name.text === 'has') {
      const set = callee.expression;
      const isAdmitted = (ts.isIdentifier(set) && set.text === 'admitted')
        || (ts.isPropertyAccessExpression(set) && set.name.text === 'admitted');
      if (isAdmitted) return [node.arguments[0]];
    }
  }
  if (ts.isJsxAttribute(node) && ts.isJsxOpeningLikeElement(node.parent.parent)) {
    const component = node.parent.parent.tagName.getText();
    if (ASKING_PROPS[component] === node.name.getText() && node.initializer) {
      if (ts.isStringLiteral(node.initializer)) return [node.initializer];
      if (ts.isJsxExpression(node.initializer) && node.initializer.expression) return [node.initializer.expression];
    }
  }
  if (ts.isVariableDeclaration(node) && node.name.getText() === BINDING_TABLE && node.initializer
    && ts.isCallExpression(node.initializer) && ts.isObjectLiteralExpression(node.initializer.arguments[0])) {
    return node.initializer.arguments[0].properties.map((property) => (property as ts.PropertyAssignment).initializer);
  }
  return [];
}

function census() {
  const ids: Array<{ id: string; at: string }> = [];
  const passed = new Set<string>();
  const unread: string[] = [];
  for (const file of productFiles) {
    const relative = path.relative(SRC, file);
    const visit = (node: ts.Node): void => {
      for (const expression of asked(node, relative)) {
        const line = source(file).getLineAndCharacterOfPosition(expression.getStart()).line + 1;
        const found = read(expression, file);
        ids.push(...found.ids.map((id) => ({ id, at: `${relative}:${line}` })));
        found.passed.forEach((name) => passed.add(`${relative} ${name}`));
        unread.push(...found.unread.map((name) => `${relative}:${line} ${name}`));
      }
      ts.forEachChild(node, visit);
    };
    visit(source(file));
  }
  return { ids, passed: [...passed].sort(), unread };
}

describe('capability ids the portal asks the projection for', () => {
  const found = census();

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every id asked for is one the server can emit', () => {
    expect(found.ids.filter(({ id }) => !EMITTABLE_CAPABILITY_IDS.has(id))).toEqual([]);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: every ask is read, and every passed-in id is accounted for', () => {
    expect(found.unread).toEqual([]);
    expect(found.passed).toEqual(Object.keys(PASSED_THROUGH).sort());
    // The census is not vacuous: the binding table alone holds this many.
    expect(found.ids.length).toBeGreaterThan(40);
  });

  it('feature 41 BP-UX-SURFACE-AUTHORITY-001 FR-009: only the projection client reads the endpoint', () => {
    const readers = productFiles
      .filter((file) => /['"`]\/me\/capabilities/.test(readFileSync(file, 'utf8')))
      .map((file) => path.relative(SRC, file));
    expect(readers).toEqual(['components/navigation/capability-projection/capabilityProjectionClient.ts']);
  });
});

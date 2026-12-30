/**
 * Feature 41 FR-009.a: finds every capability id the portal asks the projection
 * for. Pure: the caller hands in the product source texts, keyed by their path
 * under apps/portal/src, and reads back what the portal asks. An id that reaches
 * an ask through a parameter or a prop is returned as passed in; anything that
 * cannot be read is returned as unread.
 */
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ts = createRequire(path.join(ROOT, 'apps/portal/package.json'))('typescript');

/** Calls whose argument at this index is an operation id. */
const ASKING_CALLS = { useIsOperationAdmitted: 0, projectionAdmits: 1 };
/** JSX props that carry an operation id to an ask, by component. */
const ASKING_PROPS = {
  VersionTransitionAction: 'operation',
  CorrectWithReason: 'correctionOperationId',
  AttendanceMarkCorrection: 'operationId',
  AttendanceCommittedMarks: 'operationId',
  CommittedMarkRow: 'operationId',
  InKindAcceptanceCorrection: 'operationId',
};
/** The route to operation table: every value is asked for. */
export const BINDING_TABLE = 'NAV_OPERATION_BINDINGS';
/** The second table, of pages another duty also opens: every value is asked for. */
const ALSO_TABLE = 'NAV_ALSO_ADMITS';
/** Folders that build navigation entries: an entry's own `operationId` is asked for. */
const NAV_ITEM_FOLDERS = ['hooks/useRoleNavigation/', 'components/navigation/'];
/** The one function that picks an entry's id: its own `operationId`, else the table. */
const ENTRY_ID_READER = 'operationIdOf';
const ENDPOINT = /['"`]\/me\/capabilities/;

const nothing = () => ({ ids: [], passed: [], unread: [] });
const join = (a, b) => ({
  ids: [...a.ids, ...b.ids], passed: [...a.passed, ...b.passed], unread: [...a.unread, ...b.unread],
});
const bindsName = (name, wanted) =>
  ts.isIdentifier(name)
    ? name.text === wanted
    : name.elements.some((element) => ts.isBindingElement(element) && bindsName(element.name, wanted));

function reader(files) {
  const parsed = new Map();
  const source = (file) => {
    let found = parsed.get(file);
    if (!found) {
      found = ts.createSourceFile(file, files[file], ts.ScriptTarget.Latest, true);
      parsed.set(file, found);
    }
    return found;
  };

  function moduleFile(from, specifier) {
    const base = specifier.startsWith('@/') ? specifier.slice(2)
      : specifier.startsWith('.') ? path.posix.join(path.posix.dirname(from), specifier) : null;
    if (!base) return null;
    return ['.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => base + end)
      .find((file) => Object.hasOwn(files, file)) ?? null;
  }

  /** What `name` holds where `at` uses it: a constant's value, or a value passed in. */
  function lookUp(name, at, file, seen) {
    for (let scope = at.parent; scope; scope = scope.parent) {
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

  function exported(name, file, seen) {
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
  function read(node, file, seen = new Set()) {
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

  return { source, read };
}

/** The expression a node asks the projection about, if it asks. */
function asked(node, file) {
  if (ts.isPropertyAssignment(node) && node.name.getText() === 'operationId'
    && NAV_ITEM_FOLDERS.some((folder) => file.startsWith(folder))) return [node.initializer];
  if (ts.isCallExpression(node)) {
    const callee = node.expression;
    if (ts.isIdentifier(callee) && Object.hasOwn(ASKING_CALLS, callee.text)) return [node.arguments[ASKING_CALLS[callee.text]]];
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
  if (ts.isVariableDeclaration(node) && [BINDING_TABLE, ALSO_TABLE].includes(node.name.getText()) && node.initializer
    && ts.isCallExpression(node.initializer) && ts.isObjectLiteralExpression(node.initializer.arguments[0])) {
    // A route another duty also opens may name one id or a list of them.
    return node.initializer.arguments[0].properties.flatMap((property) =>
      ts.isArrayLiteralExpression(property.initializer) ? [...property.initializer.elements] : [property.initializer]);
  }
  return [];
}

/** Every id asked for, with where; the passed-in names; and what could not be read. */
export function census(files) {
  const { source, read } = reader(files);
  const ids = [];
  const passed = new Set();
  const unread = [];
  for (const file of Object.keys(files)) {
    const visit = (node) => {
      for (const expression of asked(node, file)) {
        const line = source(file).getLineAndCharacterOfPosition(expression.getStart()).line + 1;
        const found = read(expression, file);
        ids.push(...found.ids.map((id) => ({ id, at: `${file}:${line}` })));
        found.passed.forEach((name) => passed.add(`${file} ${name}`));
        unread.push(...found.unread.map((name) => `${file}:${line} ${name}`));
      }
      ts.forEachChild(node, visit);
    };
    visit(source(file));
  }
  return { ids, passed: [...passed].sort(), unread };
}

/** The files that name the projection endpoint themselves. */
export function endpointReaders(files) {
  return Object.keys(files).filter((file) => ENDPOINT.test(files[file]));
}

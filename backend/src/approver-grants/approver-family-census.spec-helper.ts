import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import * as ts from 'typescript';
import { APPROVER_FAMILIES } from './approver-families';

/** Every production source under `root`, except the adapter's own folder. */
export function productionSources(root: string): Map<string, string> {
  const found = new Map<string, string>();
  const walk = (folder: string) => {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (relative(root, path) !== 'approver-grants') walk(path);
      } else if (
        entry.name.endsWith('.ts') &&
        !/\.(spec|test|spec-helper|d)\.ts$/.test(entry.name)
      )
        found.set(path, readFileSync(path, 'utf8'));
    }
  };
  walk(root);
  return found;
}

/** The names under which a module asks the adapter or a port for a family. */
const ASKS =
  /^(isNamedApprover|hasNamedApprover|requireNamedApprover\w*|schoolNamedApprover|requireSchoolNamedApprover\w*|approverOperation)$/;
const MENTIONS = /NamedApprover|approverOperation|\.decision\(/;

/** A compiler over the given sources that follows relative imports only. */
function program(sources: ReadonlyMap<string, string>) {
  const options: ts.CompilerOptions = {
    noEmit: true,
    strict: true,
    target: ts.ScriptTarget.ES2022,
    types: [],
    skipLibCheck: true,
    experimentalDecorators: true,
  };
  const host = ts.createCompilerHost(options, true);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  host.readFile = (path) => sources.get(path) ?? readFile(path);
  host.fileExists = (path) => sources.has(path) || fileExists(path);
  host.resolveModuleNameLiterals = (literals, from) =>
    literals.map(({ text }) => {
      if (!text.startsWith('.')) return { resolvedModule: undefined };
      const base = resolve(dirname(from), text);
      const path = [`${base}.ts`, join(base, 'index.ts')].find(
        (candidate) => sources.has(candidate) || existsSync(candidate),
      );
      return {
        resolvedModule: path
          ? { resolvedFileName: path, extension: ts.Extension.Ts }
          : undefined,
      };
    });
  const roots = [...sources]
    .filter(([, text]) => MENTIONS.test(text))
    .map(([path]) => path);
  return { built: ts.createProgram(roots, options, host), roots };
}

function literals(type: ts.Type): string[] | null {
  const parts = type.isUnion() ? type.types : [type];
  const present = parts.filter(
    (part) => !(part.flags & (ts.TypeFlags.Undefined | ts.TypeFlags.Null)),
  );
  const values = present.flatMap((part) =>
    part.isStringLiteral() ? [part.value] : [],
  );
  return present.length > 0 && values.length === present.length ? values : null;
}

/** The strings an expression can be, or null when the compiler cannot say. */
function strings(
  checker: ts.TypeChecker,
  node: ts.Expression,
): string[] | null {
  if (ts.isStringLiteralLike(node)) return [node.text];
  if (!ts.isTemplateExpression(node))
    return literals(checker.getTypeAtLocation(node));
  let built = [node.head.text];
  for (const span of node.templateSpans) {
    const values = strings(checker, span.expression);
    if (!values) return null;
    built = built.flatMap((start) =>
      values.map((value) => `${start}${value}${span.literal.text}`),
    );
  }
  return built;
}

function calleeName(call: ts.CallExpression): string | undefined {
  const callee = call.expression;
  if (ts.isIdentifier(callee)) return callee.text;
  if (!ts.isPropertyAccessExpression(callee)) return undefined;
  if (callee.name.text !== 'decision') return callee.name.text;
  return /named|approver/i.test(callee.expression.getText())
    ? 'isNamedApprover'
    : undefined;
}

/** Undefined means the call passes no family (a wrapper's own helper). */
function familyOf(
  checker: ts.TypeChecker,
  call: ts.CallExpression,
  name: string,
): string[] | null | undefined {
  const parameters = checker.getResolvedSignature(call)?.parameters ?? [];
  const index = parameters.findIndex((p) => /^family$|Family$/.test(p.name));
  if (index >= 0 && call.arguments[index])
    return strings(checker, call.arguments[index]);
  for (const argument of call.arguments) {
    if (ts.isObjectLiteralExpression(argument))
      for (const property of argument.properties) {
        if (property.name?.getText() !== 'family') continue;
        if (ts.isPropertyAssignment(property))
          return strings(checker, property.initializer);
        if (ts.isShorthandPropertyAssignment(property)) {
          // The name alone reads as the widened property type.
          const value = checker.getShorthandAssignmentValueSymbol(property);
          return value
            ? literals(checker.getTypeOfSymbolAtLocation(value, property))
            : null;
        }
      }
    const held = checker.getTypeAtLocation(argument).getProperty('family');
    if (held)
      return literals(checker.getTypeOfSymbolAtLocation(held, argument));
  }
  // The port shape (school, family, person) when no parameter says more.
  return /^(is|has)NamedApprover$/.test(name) && call.arguments[1]
    ? strings(checker, call.arguments[1])
    : undefined;
}

/** Asked of the platform's own lifecycle authority (feature 08 FR-010, FR-011),
 * never of a school nomination: APPROVER_FAMILIES stays without them. */
const PLATFORM_AUTHORITY_FAMILIES = [
  'release.profile_cells',
  'release.cohort_membership',
];

/** One line for each ask whose family is unlisted or cannot be resolved. */
export function censusFamilies(
  root: string,
  sources: ReadonlyMap<string, string>,
): { asks: number; failures: string[] } {
  const listed: ReadonlySet<string> = new Set([
    ...APPROVER_FAMILIES,
    ...PLATFORM_AUTHORITY_FAMILIES,
  ]);
  const { built, roots } = program(sources);
  const checker = built.getTypeChecker();
  let asks = 0;
  const failures: string[] = [];
  for (const path of roots) {
    const file = built.getSourceFile(path);
    if (!file) throw new Error(`census could not read ${path}`);
    const visit = (node: ts.Node) => {
      ts.forEachChild(node, visit);
      if (!ts.isCallExpression(node)) return;
      const name = calleeName(node);
      if (!name || !ASKS.test(name)) return;
      const families = familyOf(checker, node, name);
      if (families === undefined) return;
      asks += 1;
      const line = file.getLineAndCharacterOfPosition(node.getStart()).line;
      const site = `${relative(root, path)}:${line + 1}`;
      if (families === null) failures.push(`${site} cannot be resolved`);
      else
        for (const family of families)
          if (!listed.has(family))
            failures.push(`${site} unlisted '${family}'`);
    };
    visit(file);
  }
  return { asks, failures: failures.sort() };
}

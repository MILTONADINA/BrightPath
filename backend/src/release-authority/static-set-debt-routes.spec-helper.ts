/**
 * INV-AUTHZ-357 (verdict finding 1, 2026-12-18): the routes each UNCONVERTED
 * INV-AUTHZ-190 debt set actually guards, derived from the sources instead of
 * the hand-typed `catalogue` field of STATIC_SET_DEBT_COVERAGE.
 *
 * 1. Debt symbols. Seed: the set itself, and every DI token a module that
 *    reads it (staticSetReads) provides from it
 *    (`{ provide: TOKEN, useValue|useFactory: ...SET... }`). Closure: any
 *    top-level guard class (`*Guard`), decorator or helper function, or
 *    constant that references a debt symbol is one too (so a token-injecting
 *    guard, a decorator composite or a guard-chain array is followed). A
 *    service class is not followed: it never stands in a route decorator.
 * 2. Routes. Every @Controller handler whose class or method decorators
 *    mention a debt symbol (anywhere inside the decorator expression, e.g.
 *    `@UseGuards(...LIBRARY_ROUTE_GUARDS)`) is guarded by that set; its
 *    compiled binding is `VERB /api/v1/<controller path>/<method path>`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import * as ts from 'typescript';

const SRC = join(__dirname, '..');
const VERBS = new Set(['Get', 'Post', 'Put', 'Patch', 'Delete']);

interface Source {
  readonly rel: string;
  readonly sf: ts.SourceFile;
}

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) sources(path, out);
    else if (
      entry.endsWith('.ts') &&
      !/\.(spec|test|e2e-spec)\.ts$|\.spec-helper\.ts$|\.d\.ts$/.test(entry)
    )
      out.push(path);
  }
  return out;
}

let cached: Source[] | undefined;
function files(): Source[] {
  cached ??= sources(SRC).map((path) => ({
    rel: relative(SRC, path).split('\\').join('/'),
    sf: ts.createSourceFile(
      path,
      readFileSync(path, 'utf8'),
      ts.ScriptTarget.Latest,
      true,
    ),
  }));
  return cached;
}

function identifiers(node: ts.Node, out = new Set<string>()): Set<string> {
  if (ts.isIdentifier(node)) out.add(node.text);
  // forEachChild stops at the first truthy callback result: return nothing.
  node.forEachChild((child) => {
    identifiers(child, out);
  });
  return out;
}

/** Top-level named declarations: name -> declaration node. */
function topLevel(sf: ts.SourceFile): Map<string, ts.Node> {
  const out = new Map<string, ts.Node>();
  for (const stmt of sf.statements) {
    if (
      (ts.isClassDeclaration(stmt) || ts.isFunctionDeclaration(stmt)) &&
      stmt.name
    )
      out.set(stmt.name.text, stmt);
    else if (ts.isVariableStatement(stmt))
      for (const d of stmt.declarationList.declarations)
        if (ts.isIdentifier(d.name)) out.set(d.name.text, d);
  }
  return out;
}

/** A declaration that can stand in (or feed) a route decorator. */
function followable(name: string, node: ts.Node): boolean {
  if (ts.isClassDeclaration(node)) return /Guard$/.test(name);
  return true;
}

/** Tokens a module provides from the set: `{ provide: T, use*: ...SET... }`. */
function providedTokens(sf: ts.SourceFile, set: string): string[] {
  const out: string[] = [];
  const visit = (n: ts.Node) => {
    if (ts.isObjectLiteralExpression(n)) {
      let token: string | undefined;
      let uses = false;
      for (const p of n.properties) {
        if (!ts.isPropertyAssignment(p) || !ts.isIdentifier(p.name)) continue;
        if (p.name.text === 'provide' && ts.isIdentifier(p.initializer))
          token = p.initializer.text;
        else if (
          /^use(Value|Factory)$/.test(p.name.text) &&
          identifiers(p.initializer).has(set)
        )
          uses = true;
      }
      if (token && uses) out.push(token);
    }
    n.forEachChild(visit);
  };
  visit(sf);
  return out;
}

/** Debt symbols of one set, given the files that read it. */
export function debtSymbols(set: string, readers: readonly string[]): string[] {
  const all = files();
  const symbols = new Set<string>([set]);
  for (const { rel, sf } of all)
    if (readers.includes(rel))
      for (const token of providedTokens(sf, set)) symbols.add(token);
  const decls = all.flatMap(({ rel, sf }) =>
    /\.(module|controller)\.ts$/.test(rel)
      ? []
      : [...topLevel(sf)]
          .filter(([name, node]) => followable(name, node))
          .map(([name, node]) => ({ name, refs: identifiers(node) })),
  );
  for (let grew = true; grew;) {
    grew = false;
    for (const { name, refs } of decls)
      if (!symbols.has(name) && [...refs].some((r) => symbols.has(r))) {
        symbols.add(name);
        grew = true;
      }
  }
  symbols.delete(set);
  return [...symbols].sort();
}

function decoratorsOf(node: ts.Node): readonly ts.Decorator[] {
  return ts.canHaveDecorators(node) ? (ts.getDecorators(node) ?? []) : [];
}

function calleeName(d: ts.Decorator): string | undefined {
  const e = ts.isCallExpression(d.expression)
    ? d.expression.expression
    : d.expression;
  return ts.isIdentifier(e) ? e.text : undefined;
}

/** First string path argument of a route decorator ('' when none). */
function pathArg(d: ts.Decorator): string | undefined {
  if (!ts.isCallExpression(d.expression)) return '';
  const [arg] = d.expression.arguments;
  if (arg === undefined) return '';
  if (ts.isStringLiteralLike(arg)) return arg.text;
  if (ts.isObjectLiteralExpression(arg)) {
    const path = arg.properties.find(
      (p): p is ts.PropertyAssignment =>
        ts.isPropertyAssignment(p) &&
        ts.isIdentifier(p.name) &&
        p.name.text === 'path',
    );
    if (path === undefined) return '';
    if (ts.isStringLiteralLike(path.initializer)) return path.initializer.text;
  }
  return undefined; // computed: unresolvable, reported by the caller
}

function binding(verb: string, base: string, sub: string): string {
  const path = ['api/v1', base, sub]
    .flatMap((part) => part.split('/'))
    .filter((part) => part.length > 0)
    .join('/');
  return `${verb.toUpperCase()} /${path}`;
}

export interface GuardedRoute {
  readonly at: string;
  /** Compiled binding, or null when a path argument is not a literal. */
  readonly binding: string | null;
}

/** Every controller route whose decorators mention one of the symbols. */
export function guardedRoutes(symbols: ReadonlySet<string>): GuardedRoute[] {
  const out: GuardedRoute[] = [];
  const mentions = (ds: readonly ts.Decorator[]) =>
    ds.some((d) => [...identifiers(d)].some((id) => symbols.has(id)));
  for (const { rel, sf } of files()) {
    if (!sf.text.includes('@Controller')) continue;
    for (const cls of sf.statements) {
      if (!ts.isClassDeclaration(cls) || !cls.name) continue;
      const classDs = decoratorsOf(cls);
      const ctrl = classDs.find((d) => calleeName(d) === 'Controller');
      if (ctrl === undefined) continue;
      const classHit = mentions(classDs);
      for (const m of cls.members) {
        if (!ts.isMethodDeclaration(m) || !ts.isIdentifier(m.name)) continue;
        const ds = decoratorsOf(m);
        const verb = ds.find((d) => VERBS.has(calleeName(d) ?? ''));
        if (verb === undefined || !(classHit || mentions(ds))) continue;
        const base = pathArg(ctrl);
        const sub = pathArg(verb);
        out.push({
          at: `${rel}::${cls.name.text}.${m.name.text}`,
          binding:
            base === undefined || sub === undefined
              ? null
              : binding(calleeName(verb)!, base, sub),
        });
      }
    }
  }
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Feature 79 FR-001 / FR-005 / FR-014 / FR-015 - route and DTO inventory.
 *
 * Builds the RouteInventoryEntry list (controller, method, path, DTO binding,
 * body cap) and the DTO bound findings from the TypeScript AST of the checked-
 * in sources, so the inventory test covers every handler, not a sample. It
 * proves conformance PER ENDPOINT (FR-005): the specs compare the findings
 * with a fingerprint baseline that may only shrink. Pure apart from reading
 * the source files it is given.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as ts from 'typescript';
import { resolveBodyCap } from './body-cap.middleware';

const HTTP_DECORATORS = new Set(['Get', 'Post', 'Put', 'Patch', 'Delete']);

export interface RouteInventoryEntry {
  file: string;
  controller: string;
  handler: string;
  method: string;
  path: string;
  /** `@Body()` / `@Query()` whole-object bindings and their declared types. */
  bodyType: string | null;
  queryType: string | null;
  bodyCapBytes: number | null;
}

export interface InventoryFinding {
  /** Stable fingerprint `rule|file|symbol` used by the ratchet baseline. */
  fingerprint: string;
  rule:
    | 'raw_body_type'
    | 'raw_query_type'
    | 'string_without_max_length'
    | 'array_without_max_size'
    | 'nested_without_validate_nested'
    | 'page_size_over_100';
}

function decoratorsOf(node: ts.Node): ts.Decorator[] {
  return (
    (ts.canHaveDecorators(node)
      ? ts.getDecorators(node)
      : undefined
    )?.slice() ?? []
  );
}

function decoratorName(d: ts.Decorator): string {
  const e = d.expression;
  if (ts.isCallExpression(e)) return e.expression.getText();
  return e.getText();
}

function decoratorArg(d: ts.Decorator): string {
  const e = d.expression;
  if (
    ts.isCallExpression(e) &&
    e.arguments[0] &&
    ts.isStringLiteralLike(e.arguments[0])
  ) {
    return e.arguments[0].text;
  }
  return '';
}

/** A binding type is acceptable only when it names a class (no any/Record/inline). */
export function isRawBindingType(typeText: string | null): boolean {
  if (typeText === null) return false;
  const t = typeText.replace(/\s+/g, '');
  return (
    t === '' ||
    t === 'any' ||
    t === 'unknown' ||
    t === 'object' ||
    t === 'Object' ||
    t.startsWith('Record<') ||
    t.startsWith('{') ||
    t.startsWith('Partial<') ||
    (t.endsWith('[]') && /^(any|unknown|object)\[\]$/.test(t))
  );
}

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(
    file,
    fs.readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
  );
}

/** Inventory every HTTP handler declared in the given controller files. */
export function inventoryControllers(
  files: readonly string[],
  root: string,
): RouteInventoryEntry[] {
  const out: RouteInventoryEntry[] = [];
  for (const file of files) {
    const sf = parse(file);
    const rel = path.relative(root, file);
    sf.forEachChild((node) => {
      if (!ts.isClassDeclaration(node) || !node.name) return;
      const ctrl = decoratorsOf(node).find(
        (d) => decoratorName(d) === 'Controller',
      );
      if (!ctrl) return;
      const base = decoratorArg(ctrl);
      for (const member of node.members) {
        if (!ts.isMethodDeclaration(member)) continue;
        const http = decoratorsOf(member).find((d) =>
          HTTP_DECORATORS.has(decoratorName(d)),
        );
        if (!http) continue;
        const method = decoratorName(http).toUpperCase();
        const routePath = `/api/v1/${[base, decoratorArg(http)].filter(Boolean).join('/')}`;
        let bodyType: string | null = null;
        let queryType: string | null = null;
        for (const p of member.parameters) {
          for (const d of decoratorsOf(p)) {
            const name = decoratorName(d);
            const whole = !decoratorArg(d);
            const typeText = p.type ? p.type.getText() : '';
            if (name === 'Body' && whole) bodyType = typeText;
            if (name === 'Query' && whole) queryType = typeText;
          }
        }
        const hasBody =
          (method !== 'GET' && method !== 'DELETE') || bodyType !== null;
        out.push({
          file: rel,
          controller: node.name.text,
          handler: member.name.getText(),
          method,
          path: routePath.replace(/\/+/g, '/'),
          bodyType,
          queryType,
          bodyCapBytes: hasBody ? resolveBodyCap(method, routePath) : null,
        });
      }
    });
  }
  return out;
}

/** FR-001 findings: handlers that bind a raw (non-class) body or query. */
export function routeBindingFindings(
  entries: readonly RouteInventoryEntry[],
): InventoryFinding[] {
  const findings: InventoryFinding[] = [];
  for (const e of entries) {
    const symbol = `${e.controller}.${e.handler}`;
    if (isRawBindingType(e.bodyType)) {
      findings.push({
        rule: 'raw_body_type',
        fingerprint: `raw_body_type|${e.file}|${symbol}`,
      });
    }
    if (isRawBindingType(e.queryType)) {
      findings.push({
        rule: 'raw_query_type',
        fingerprint: `raw_query_type|${e.file}|${symbol}`,
      });
    }
  }
  return findings;
}

const VALIDATOR_DECORATOR =
  /^(Is[A-Z]|Max|Min|Length|Matches|Array|ValidateNested|Equals|Contains)/;

const PAGE_SIZE_NAMES = new Set([
  'limit',
  'pageSize',
  'page_size',
  'perPage',
  'per_page',
  'take',
]);

function maxArg(decs: ts.Decorator[], name: string): number | null {
  const d = decs.find((x) => decoratorName(x) === name);
  if (!d || !ts.isCallExpression(d.expression)) return null;
  const a = d.expression.arguments[0];
  return a && ts.isNumericLiteral(a)
    ? Number(a.text)
    : Number.POSITIVE_INFINITY;
}

/** FR-014 / FR-015 findings over DTO class properties. */
export function dtoBoundFindings(
  files: readonly string[],
  root: string,
): InventoryFinding[] {
  const findings: InventoryFinding[] = [];
  for (const file of files) {
    const sf = parse(file);
    const rel = path.relative(root, file);
    sf.forEachChild((node) => {
      if (!ts.isClassDeclaration(node) || !node.name) return;
      for (const m of node.members) {
        if (!ts.isPropertyDeclaration(m) || !m.type) continue;
        const decs = decoratorsOf(m);
        const names = new Set(decs.map(decoratorName));
        // Only validated input properties count (response DTOs carry only
        // @ApiProperty and are not request bounds).
        if (![...names].some((n) => VALIDATOR_DECORATOR.test(n))) continue;
        const symbol = `${node.name.text}.${m.name.getText()}`;
        const type = m.type.getText().replace(/\s+/g, '');
        const add = (rule: InventoryFinding['rule']) =>
          findings.push({ rule, fingerprint: `${rule}|${rel}|${symbol}` });
        const closedString = [
          'IsUUID',
          'IsEnum',
          'IsIn',
          'IsDateString',
          'IsISO8601',
          'Length',
          'Matches',
          'IsBooleanString',
          'IsNumberString',
        ].some((n) => names.has(n));
        if (
          /^string(\|null|\|undefined)*$/.test(type) &&
          names.has('IsString') &&
          !names.has('MaxLength') &&
          !closedString
        ) {
          add('string_without_max_length');
        }
        if (
          (type.endsWith('[]') || type.startsWith('Array<')) &&
          !names.has('ArrayMaxSize')
        ) {
          add('array_without_max_size');
        }
        if (
          names.has('Type') &&
          !names.has('ValidateNested') &&
          !/^(Number|Date|Boolean|String)/.test(type)
        ) {
          const typeDec =
            decs.find((d) => decoratorName(d) === 'Type')?.getText() ?? '';
          if (!/=>\s*(Number|Date|Boolean|String)\b/.test(typeDec))
            add('nested_without_validate_nested');
        }
        if (PAGE_SIZE_NAMES.has(m.name.getText())) {
          const max = maxArg(decs, 'Max');
          if (max === null || max > 100) add('page_size_over_100');
        }
      }
    });
  }
  return findings;
}

/** Recursively list files under `dir` whose name matches `suffix`. */
export function listSourceFiles(dir: string, suffix: RegExp): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSourceFiles(full, suffix));
    else if (suffix.test(entry.name) && !entry.name.endsWith('.spec.ts'))
      out.push(full);
  }
  return out.sort();
}

/** Ratchet comparison: new findings fail; fixed ones must leave the baseline. */
export function compareWithBaseline(
  findings: readonly InventoryFinding[],
  baseline: readonly string[],
): { added: string[]; stale: string[] } {
  const now = new Set(findings.map((f) => f.fingerprint));
  const base = new Set(baseline);
  return {
    added: [...now].filter((f) => !base.has(f)).sort(),
    stale: [...base].filter((f) => !now.has(f)).sort(),
  };
}

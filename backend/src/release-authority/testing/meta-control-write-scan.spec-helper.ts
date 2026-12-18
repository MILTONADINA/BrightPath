/**
 * INV-AUTHZ-201 / INV-AUTHZ-203 static write census.
 *
 * From a handler's entry file, follow every runtime relative import (type-only
 * imports, Nest modules, DTOs, guards and test files are not followed: guards
 * are request admission, proven over HTTP by INV-AUTHZ-202) and collect every
 * Prisma delegate write (`.<model>.create|update|upsert|delete...(`) whose
 * delegate is a model of `prisma/schema.prisma`, and every raw
 * `INSERT INTO | UPDATE | DELETE FROM <table>` statement. The closure is an
 * over-approximation of what the handler can write: an imported helper whose
 * write the handler never reaches still counts, so the declared set is an
 * upper bound, never a sample.
 */
import { existsSync, readFileSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';

export const BACKEND_SRC = resolve(__dirname, '..', '..');
const SCHEMA = resolve(BACKEND_SRC, '..', 'prisma', 'schema.prisma');

const WRITE_CALL =
  /\.(\w+)\.(create|createMany|createManyAndReturn|update|updateMany|updateManyAndReturn|upsert|delete|deleteMany)\(/g;
const RAW_WRITE =
  /\b(?:INSERT\s+INTO|UPDATE|DELETE\s+FROM)\s+(?:public\.)?"?([a-z_]+)"?\s/g;
const NOT_FOLLOWED = /\.module\.ts$|\.dto\.ts$|\.guard\.ts$|\.spec|spec-helper/;

/** Comments are not code: a write named in prose is not a write. */
export function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
    .replace(/(^|[^:'"`\\])\/\/.*$/gm, (_line, lead: string) => lead);
}

export interface SchemaModels {
  /** model name -> carries a `tenant_id` column */
  readonly tenantScoped: ReadonlyMap<string, boolean>;
}

export function readSchemaModels(text = readFileSync(SCHEMA, 'utf8')) {
  const tenantScoped = new Map<string, boolean>();
  for (const match of text.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gm))
    tenantScoped.set(match[1], /^\s+tenant_id\s/m.test(match[2]));
  return { tenantScoped } satisfies SchemaModels;
}

function runtimeImports(file: string): string[] {
  const source = readFileSync(file, 'utf8');
  const found: string[] = [];
  for (const match of source.matchAll(
    /^import\s+(type\s+)?([^;]*?)from\s+'(\.[^']+)';/gms,
  )) {
    if (match[1]) continue;
    const names = match[2].trim();
    if (/^\{[^}]*\}$/.test(names)) {
      const members = names
        .replace(/[{}\s]/g, ' ')
        .split(',')
        .map((name) => name.trim())
        .filter(Boolean);
      if (members.every((name) => name.startsWith('type '))) continue;
    }
    const base = resolve(dirname(file), match[3]);
    const target = [`${base}.ts`, join(base, 'index.ts')].find((candidate) =>
      existsSync(candidate),
    );
    if (target) found.push(target);
  }
  return found;
}

/** Every file the entry can execute, relative to backend/src. */
export function importClosure(entry: string): string[] {
  const start = resolve(BACKEND_SRC, entry);
  if (!existsSync(start)) throw new Error(`missing handler entry ${entry}`);
  const seen = new Set<string>();
  const stack = [start];
  while (stack.length > 0) {
    const file = stack.pop() as string;
    if (seen.has(file)) continue;
    seen.add(file);
    if (file !== start && NOT_FOLLOWED.test(file)) continue;
    stack.push(...runtimeImports(file));
  }
  return [...seen].map((file) => relative(BACKEND_SRC, file)).sort();
}

export interface WriteSite {
  readonly file: string;
  readonly line: number;
  readonly table: string;
  readonly call: string;
  /** The call's argument text (comments removed), or the raw statement. */
  readonly argument: string;
}

function argumentOf(source: string, open: number): string {
  let depth = 1;
  let index = open;
  while (index < source.length && depth > 0) {
    if (source[index] === '(') depth += 1;
    else if (source[index] === ')') depth -= 1;
    index += 1;
  }
  return source.slice(open, index - 1);
}

/**
 * The raw statement from `start` to the backtick that closes its template.
 * A `${...}` interpolation may itself hold a template literal, so backticks
 * inside an interpolation never end the statement.
 */
export function rawStatementAt(source: string, start: number): string {
  let depth = 0;
  let index = start;
  while (index < source.length) {
    const char = source[index];
    if (depth === 0 && char === '`') break;
    if (char === '$' && source[index + 1] === '{') {
      depth += 1;
      index += 2;
      continue;
    }
    if (depth > 0 && char === '`') {
      const close = source.indexOf('`', index + 1);
      index = close < 0 ? source.length : close + 1;
      continue;
    }
    if (depth > 0 && char === '}') depth -= 1;
    index += 1;
  }
  return source.slice(start, index);
}

/** Every Prisma-model or raw-SQL write site in one source text. */
export function writeSitesIn(
  file: string,
  text: string,
  models: SchemaModels,
): WriteSite[] {
  const source = stripComments(text);
  const lineOf = (offset: number) => source.slice(0, offset).split('\n').length;
  const sites: WriteSite[] = [];
  for (const match of source.matchAll(WRITE_CALL)) {
    if (!models.tenantScoped.has(match[1])) continue;
    const open = (match.index ?? 0) + match[0].length;
    sites.push({
      file,
      line: lineOf(match.index ?? 0),
      table: match[1],
      call: `${match[1]}.${match[2]}`,
      argument: argumentOf(source, open),
    });
  }
  for (const match of source.matchAll(RAW_WRITE)) {
    const start = match.index ?? 0;
    sites.push({
      file,
      line: lineOf(start),
      table: match[1],
      call: `raw:${match[1]}`,
      argument: rawStatementAt(source, start),
    });
  }
  return sites;
}

/** Every write site reachable from one handler entry file. */
export function writeSites(entry: string, models: SchemaModels): WriteSite[] {
  return importClosure(entry).flatMap((file) =>
    writeSitesIn(
      file,
      readFileSync(resolve(BACKEND_SRC, file), 'utf8'),
      models,
    ),
  );
}

/**
 * A tenant-table write carries its tenant predicate at the call site when its
 * argument names the tenant column or spreads a scope object built from one.
 * Anything else must be a reviewed exception (INV-AUTHZ-203).
 */
export function carriesTenantPredicate(site: WriteSite): boolean {
  return /\btenant_id\b|\btenantId\b|\.\.\.(?:scope|where|tenantScope|tenantWhere)\b/.test(
    site.argument,
  );
}

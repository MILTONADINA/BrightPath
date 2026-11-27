#!/usr/bin/env node
/**
 * INV-CONTRACT-008 — shipped code must not depend on an unapplied migration.
 * INV-CONTRACT-031 — prisma.assessments (the only soft-delete model this gate
 * covers) is never written through upsert.
 *
 * `supabase/migrations/` is a queue, not the production schema. Production is
 * represented by the Prisma baseline plus the vendored applied DDL. Gate [43]
 * therefore resolves shipped RPC, table, and column references against those
 * two APPLIED files. Known pending names remain visible in the baseline; a new
 * undeclared dependency fails immediately.
 *
 * R121 exposed why the original RPC-only implementation was unsafe: live
 * NestJS routes compiled against desired Prisma models for tables and columns
 * that production does not have. INV-VERIFY-011 requires every parser below to
 * accept qualified/unqualified and quoted/unquoted DDL instead of assuming one
 * house style. Tests are scanned separately for honest pending-migration
 * markers; they never count as shipped dependencies.
 *
 * Usage:
 *   node scripts/check-applied-schema-deps.mjs
 *   node scripts/check-applied-schema-deps.mjs --update
 *   node scripts/check-applied-schema-deps.mjs --selftest
 *   node scripts/check-applied-schema-deps.mjs --prod-ledger   # SHIP-TIME: applied = production ledger (APPLIED_THROUGH); default = whole migration chain (OWNER-2026-11-08-LOCAL)
 */
import {
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  statSync,
} from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import ts from 'typescript';
import {
  APPLIED_THROUGH,
  backfilledColumnsFor,
  buildAppliedDdl,
  ledgerHead,
  LOCAL_CHAIN_HEAD,
} from './vendor-applied-ddl.mjs';
import {
  compareIdentityRecordDebt,
  updateShrinkOnlyRatchet,
} from './shrink-only-ratchet.mjs';

const APPLIED = [
  'backend/prisma/migrations/0_baseline/migration.sql',
  'backend/prisma/applied-ddl.sql',
];
const PRISMA_SCHEMA = 'backend/prisma/schema.prisma';
const PENDING_DIR = 'supabase/migrations';
const PENDING_HELPER = 'backend/src/common/pending-schema.helper.ts';
const SCAN_ROOTS = [
  // First measurement: 211 shipped edge sources after excluding Deno tests.
  ['supabase/functions', 200],
  ['backend/src', 2_000],
];
const BASELINE_FILE = 'scripts/.applied-schema-deps-baseline';
const BASELINE_KEYS = ['rpcs', 'tables', 'columns'];

/** A walk or DDL parse that finds nothing is not a pass (INV-VERIFY-002/011). */
const MIN_APPLIED_BYTES = 100_000;
const MIN_APPLIED_TABLES = 100;
const MIN_APPLIED_COLUMNS = 1_000;
const MIN_BACKEND_SPECS = 1_000;

const IDENTIFIER = String.raw`(?:"[^"]+"|[A-Za-z_][A-Za-z0-9_]*)`;
const QUALIFIED_IDENTIFIER = String.raw`${IDENTIFIER}(?:\s*\.\s*${IDENTIFIER})?`;
const TABLE_CONSTRAINT_WORDS = new Set([
  'constraint',
  'primary',
  'unique',
  'foreign',
  'check',
  'exclude',
  'like',
]);
const SQL_NON_TABLE_WORDS = new Set([
  'select',
  'set',
  'values',
  'where',
  'returning',
  'excluded',
  'of',
  'skip',
]);
const SQL_ALIAS_TERMINATORS = new Set([
  'cross',
  'except',
  'for',
  'full',
  'group',
  'having',
  'inner',
  'intersect',
  'join',
  'left',
  'limit',
  'offset',
  'on',
  'order',
  'outer',
  'returning',
  'right',
  'set',
  'union',
  'using',
  'values',
  'where',
  'window',
]);

function identifierParts(value) {
  return [...value.matchAll(/"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*)/g)].map(
    // PostgreSQL folds unquoted identifiers to lower-case; quoted identifiers
    // retain their spelling. Treating both alike would create phantom drift.
    (match) => match[1] ?? match[2].toLowerCase(),
  );
}

function canonicalTableName(value) {
  const parts = identifierParts(value);
  if (parts.length === 1) return parts[0];
  if (parts.length !== 2) return '';
  return parts[0].toLowerCase() === 'public'
    ? parts[1]
    : `${parts[0]}.${parts[1]}`;
}

function canonicalColumnName(table, column) {
  const [name] = identifierParts(column);
  return name ? `${table}.${name}` : '';
}

/**
 * Mask comments and SQL string/dollar-quoted bodies while preserving length.
 * This stops a commented `CREATE TABLE` or a function body from manufacturing
 * an applied definition. Double-quoted identifiers remain visible.
 */
function sqlCodeOnly(sql) {
  const chars = [...sql];
  let i = 0;
  const blank = (start, end) => {
    for (let j = start; j < end; j += 1) {
      if (chars[j] !== '\n' && chars[j] !== '\r') chars[j] = ' ';
    }
  };
  while (i < chars.length) {
    if (chars[i] === '-' && chars[i + 1] === '-') {
      const start = i;
      i += 2;
      while (i < chars.length && chars[i] !== '\n') i += 1;
      blank(start, i);
      continue;
    }
    if (chars[i] === '/' && chars[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < chars.length && !(chars[i] === '*' && chars[i + 1] === '/'))
        i += 1;
      i = Math.min(chars.length, i + 2);
      blank(start, i);
      continue;
    }
    if (chars[i] === "'") {
      const start = i;
      i += 1;
      while (i < chars.length) {
        if (chars[i] === "'" && chars[i + 1] === "'") {
          i += 2;
          continue;
        }
        if (chars[i] === "'") {
          i += 1;
          break;
        }
        i += 1;
      }
      blank(start, i);
      continue;
    }
    if (chars[i] === '$') {
      const delimiter = sql.slice(i).match(/^\$[A-Za-z_0-9]*\$/)?.[0];
      if (delimiter) {
        const start = i;
        const end = sql.indexOf(delimiter, i + delimiter.length);
        i = end === -1 ? chars.length : end + delimiter.length;
        blank(start, i);
        continue;
      }
    }
    if (chars[i] === '"') {
      i += 1;
      while (i < chars.length) {
        if (chars[i] === '"' && chars[i + 1] === '"') {
          i += 2;
          continue;
        }
        if (chars[i] === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }
    i += 1;
  }
  return chars.join('');
}

/**
 * A DO body executes when its migration is applied, unlike a stored function
 * body. Re-scan direct DDL inside DO while leaving dynamic EXECUTE strings
 * masked; this keeps the gate conservative without pretending to execute SQL.
 */
function executableDdlCode(sql) {
  const code = [...sqlCodeOnly(sql)];
  const doRegex = /\bDO\s+(\$[A-Za-z_0-9]*\$)([\s\S]*?)\1/gi;
  for (const match of sql.matchAll(doRegex)) {
    const bodyOffset = match[0].indexOf(match[2]);
    const bodyStart = match.index + bodyOffset;
    const body = sqlCodeOnly(match[2]);
    for (let i = 0; i < body.length; i += 1) code[bodyStart + i] = body[i];
  }
  return code.join('');
}

function matchingParen(source, open) {
  let depth = 0;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === '(') depth += 1;
    if (source[i] === ')') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function splitTopLevel(value) {
  const out = [];
  let start = 0;
  let depth = 0;
  let quoted = false;
  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if (char === '"') {
      if (quoted && value[i + 1] === '"') {
        i += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }
    if (quoted) continue;
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (char === ',' && depth === 0) {
      out.push(value.slice(start, i));
      start = i + 1;
    }
  }
  out.push(value.slice(start));
  return out;
}

function readStaticStringAt(src, start) {
  let i = start;
  while (/\s/.test(src[i] ?? '')) i += 1;
  const quote = src[i];
  if (quote !== "'" && quote !== '"' && quote !== '`') return null;
  const contentStart = ++i;
  let value = '';
  while (i < src.length) {
    if (src[i] === '\\') {
      if (i + 1 >= src.length) return null;
      value += src[i + 1];
      i += 2;
      continue;
    }
    if (quote === '`' && src[i] === '$' && src[i + 1] === '{') return null;
    if (src[i] === quote)
      return { value, start: contentStart, end: i + 1, quote };
    value += src[i];
    i += 1;
  }
  return null;
}

/** `.rpc("name"` / `.rpc('name'` / `.rpc(`name`)`, with call positions. */
export function rpcRefsIn(src) {
  const out = [];
  const code = jsCodeOnly(src);
  const regex = /\.rpc\s*\(/g;
  for (const match of code.matchAll(regex)) {
    const literal = readStaticStringAt(src, match.index + match[0].length);
    if (!literal || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(literal.value)) continue;
    out.push({ name: literal.value, index: match.index });
  }
  return out;
}

export function rpcNamesIn(src) {
  return rpcRefsIn(src).map(({ name }) => name);
}

/**
 * Resolve custom database-function calls embedded in Prisma raw SQL.  Only
 * names from the applied/pending DDL catalog are candidates: treating every
 * `name(` token as a database dependency would misclassify SQL keywords,
 * built-ins, aliases, and ordinary expressions.
 */
export function rawSqlFunctionRefsIn(src, knownFunctions) {
  const refs = [];
  const candidates = [...knownFunctions].filter((name) =>
    /^[A-Za-z_][A-Za-z0-9_]*$/.test(name),
  );
  for (const snippet of rawSqlSnippetsIn(src)) {
    const code = sqlCodeOnly(snippet.sql);
    for (const name of candidates) {
      const escaped = escapedRegex(name);
      const regex = new RegExp(
        String.raw`(?:(?:"public"|\bpublic\b)\s*\.\s*)?(?:"${escaped}"|\b${escaped}\b)\s*\(`,
        'gi',
      );
      for (const match of code.matchAll(regex)) {
        refs.push({ name, index: snippet.index + match.index });
      }
    }
  }
  return refs;
}

/**
 * A shared RPC wrapper often receives a constant instead of a literal at the
 * `.rpc(...)` call.  When that call and an exact catalogued function-name
 * literal live in the same shipped module, retain the dependency rather than
 * letting one level of indirection make gate [43] vacuous.
 */
export function dynamicRpcFunctionRefsIn(src, knownFunctions) {
  if (!/\.rpc\s*\(/.test(jsCodeOnly(src))) return [];
  const uncommented = jsCommentsOnly(src);
  const refs = [];
  for (const name of knownFunctions) {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) continue;
    const escaped = escapedRegex(name);
    const regex = new RegExp(`(['"\x60])${escaped}\\1`, 'g');
    for (const match of uncommented.matchAll(regex)) {
      refs.push({ name, index: match.index });
    }
  }
  return refs;
}

/** Function names defined by DDL; schema qualification is optional. */
export function definedFunctionsIn(sql) {
  const code = sqlCodeOnly(sql);
  const out = new Set();
  const regex = new RegExp(
    String.raw`\bCREATE\s+(?:OR\s+REPLACE\s+)?FUNCTION\s+(${QUALIFIED_IDENTIFIER})\s*\(`,
    'gi',
  );
  for (const match of code.matchAll(regex)) {
    const parts = identifierParts(match[1]);
    if (parts.length) out.add(parts.at(-1));
  }
  return out;
}

/**
 * Parse table/column DDL as ordered state transitions, including direct DDL in
 * executable DO blocks. PostgreSQL's optional schemas, quotes, IF EXISTS and
 * ONLY grammar are accepted instead of assuming one house style
 * (INV-VERIFY-011).
 */
export function definedSchemaIn(
  sql,
  initialSchema = { tables: new Set(), columns: new Set() },
) {
  const code = executableDdlCode(sql);
  const tables = new Set(initialSchema.tables);
  const columns = new Set(initialSchema.columns);
  const events = [];
  const createRegex = new RegExp(
    String.raw`\bCREATE\s+(?:(?:GLOBAL|LOCAL)\s+)?(?:TEMP(?:ORARY)?\s+|UNLOGGED\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(${QUALIFIED_IDENTIFIER})`,
    'gi',
  );
  for (const match of code.matchAll(createRegex)) {
    const table = canonicalTableName(match[1]);
    if (!table) continue;
    const afterName = match.index + match[0].length;
    const openOffset = code.slice(afterName).search(/\S/);
    const open = openOffset === -1 ? -1 : afterName + openOffset;
    let body = '';
    if (open !== -1 && code[open] === '(') {
      const close = matchingParen(code, open);
      if (close !== -1) body = code.slice(open + 1, close);
    }
    events.push({ index: match.index, kind: 'create', table, body });
  }

  const alterRegex = new RegExp(
    String.raw`\bALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(${QUALIFIED_IDENTIFIER})\s+([\s\S]*?);`,
    'gi',
  );
  for (const match of code.matchAll(alterRegex)) {
    const table = canonicalTableName(match[1]);
    if (table)
      events.push({
        index: match.index,
        kind: 'alter',
        table,
        actions: match[2],
      });
  }

  const dropRegex = new RegExp(
    String.raw`\bDROP\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:ONLY\s+)?(${QUALIFIED_IDENTIFIER})`,
    'gi',
  );
  for (const match of code.matchAll(dropRegex)) {
    const table = canonicalTableName(match[1]);
    if (table) events.push({ index: match.index, kind: 'drop', table });
  }

  for (const event of events.sort((a, b) => a.index - b.index)) {
    if (event.kind === 'drop') {
      tables.delete(event.table);
      for (const column of [...columns])
        if (column.startsWith(`${event.table}.`)) columns.delete(column);
      continue;
    }
    if (event.kind === 'create') {
      tables.add(event.table);
      for (const part of splitTopLevel(event.body)) {
        const first = part.match(
          new RegExp(String.raw`^\s*(${IDENTIFIER})(?=\s|$)`, 'i'),
        )?.[1];
        if (!first) continue;
        const [column] = identifierParts(first);
        if (!column || TABLE_CONSTRAINT_WORDS.has(column.toLowerCase()))
          continue;
        columns.add(`${event.table}.${column}`);
      }
      continue;
    }

    // ALTER cannot manufacture a table for this gate: INV-CONTRACT-008 says a
    // shipped table must resolve to CREATE TABLE in the applied contract.
    if (!tables.has(event.table)) continue;
    for (const action of splitTopLevel(event.actions)) {
      const added = action.match(
        new RegExp(
          String.raw`^\s*ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?(${IDENTIFIER})(?=\s|$)`,
          'i',
        ),
      )?.[1];
      const [addedColumn] = added ? identifierParts(added) : [];
      if (addedColumn && !TABLE_CONSTRAINT_WORDS.has(addedColumn.toLowerCase()))
        columns.add(`${event.table}.${addedColumn}`);

      const dropped = action.match(
        new RegExp(
          String.raw`^\s*DROP\s+(?:COLUMN\s+)?(?:IF\s+EXISTS\s+)?(${IDENTIFIER})(?=\s|$)`,
          'i',
        ),
      )?.[1];
      const [droppedColumn] = dropped ? identifierParts(dropped) : [];
      if (
        droppedColumn &&
        !TABLE_CONSTRAINT_WORDS.has(droppedColumn.toLowerCase())
      )
        columns.delete(`${event.table}.${droppedColumn}`);

      const renamedColumn = action.match(
        new RegExp(
          String.raw`^\s*RENAME\s+COLUMN\s+(${IDENTIFIER})\s+TO\s+(${IDENTIFIER})(?=\s|$)`,
          'i',
        ),
      );
      if (renamedColumn) {
        const [before] = identifierParts(renamedColumn[1]);
        const [after] = identifierParts(renamedColumn[2]);
        if (before) columns.delete(`${event.table}.${before}`);
        if (after) columns.add(`${event.table}.${after}`);
      }

      const renamedTable = action.match(
        new RegExp(String.raw`^\s*RENAME\s+TO\s+(${IDENTIFIER})(?=\s|$)`, 'i'),
      )?.[1];
      if (!renamedTable) continue;
      const nextTable = canonicalTableName(renamedTable);
      if (!nextTable) continue;
      tables.delete(event.table);
      tables.add(nextTable);
      for (const column of [...columns]) {
        if (!column.startsWith(`${event.table}.`)) continue;
        columns.delete(column);
        columns.add(`${nextTable}.${column.slice(event.table.length + 1)}`);
      }
    }
  }
  return { tables, columns };
}

export function definedTablesIn(sql) {
  return definedSchemaIn(sql).tables;
}

export function definedColumnsIn(sql) {
  return definedSchemaIn(sql).columns;
}

/**
 * Delegate -> physical table/scalar-column catalog from desired Prisma schema.
 * @@map/@@schema and scalar @map aliases are honored; relation fields are not
 * database columns on the declaring model.
 */
export function prismaModelsIn(schema) {
  const blocks = [
    ...schema.matchAll(
      /^\s*model\s+([A-Za-z_][A-Za-z0-9_]*)\s*\{([\s\S]*?)^\s*\}/gm,
    ),
  ];
  const modelNames = new Set(blocks.map((match) => match[1]));
  const models = new Map();
  for (const match of blocks) {
    const [_, delegate, body] = match;
    const mappedTable = body.match(/@@map\(\s*"([^"]+)"\s*\)/)?.[1];
    const schemaName =
      body.match(/@@schema\(\s*"([^"]+)"\s*\)/)?.[1] ?? 'public';
    const table = canonicalTableName(
      schemaName === 'public'
        ? (mappedTable ?? delegate)
        : `${schemaName}.${mappedTable ?? delegate}`,
    );
    const columns = new Set();
    for (const line of body.split('\n')) {
      if (/^\s*(?:\/\/|@@|$)/.test(line) || /@ignore\b/.test(line)) continue;
      const field = line.match(
        /^\s*([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z_][A-Za-z0-9_]*)(?:\?|\[\])?/,
      );
      if (!field || modelNames.has(field[2]) || /@relation\b/.test(line))
        continue;
      const mappedColumn = line.match(/@map\(\s*"([^"]+)"\s*\)/)?.[1];
      columns.add(mappedColumn ?? field[1]);
    }
    models.set(delegate, { table, columns });
  }
  return models;
}

const PRISMA_DELEGATE_REGEX =
  /(?:\b(?:this\.)?[A-Za-z_$][\w$]*\.)+([a-z_][a-z0-9_]*)\.((?:find|create|update|upsert|delete|count|aggregate|groupBy)[A-Za-z0-9_]*)\s*\(/g;

/**
 * Only known Prisma models survive catalog lookup. This excludes `$transaction`
 * and `$queryRaw` syntactically (`$` cannot start the captured name), and also
 * excludes non-model helpers such as generic `prisma.child.findMany` fakes.
 */
export function prismaTableRefsIn(src, models) {
  const out = [];
  const code = jsCodeOnly(src);
  for (const match of code.matchAll(PRISMA_DELEGATE_REGEX)) {
    const model = models.get(match[1]);
    if (!model) continue;
    out.push({
      name: model.table,
      model: match[1],
      method: match[2],
      index: match.index,
      open: match.index + match[0].lastIndexOf('('),
    });
  }
  return out;
}

function skipJsQuoted(src, open) {
  const quote = src[open];
  for (let i = open + 1; i < src.length; i += 1) {
    if (src[i] === '\\') {
      i += 1;
      continue;
    }
    if (src[i] === quote) return i;
  }
  return src.length - 1;
}

function matchingJsBrace(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i += 1) {
    if (src[i] === "'" || src[i] === '"' || src[i] === '`') {
      i = skipJsQuoted(src, i);
      continue;
    }
    if (src[i] === '/' && src[i + 1] === '/') {
      i += 2;
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (src[i] === '/' && src[i + 1] === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 1;
      continue;
    }
    if (src[i] === '{') depth += 1;
    if (src[i] === '}' && --depth === 0) return i;
  }
  return -1;
}

function templateBodyAt(src, open) {
  let sql = '';
  const interpolations = [];
  for (let i = open + 1; i < src.length; i += 1) {
    if (src[i] === '\\') {
      sql += '  ';
      i += 1;
      continue;
    }
    if (src[i] === '`') return { sql, interpolations };
    if (src[i] === '$' && src[i + 1] === '{') {
      const close = matchingJsBrace(src, i + 1);
      if (close === -1) return { sql, interpolations };
      interpolations.push({
        source: src.slice(i + 2, close),
        index: i + 2,
      });
      sql += ' '.repeat(close - i + 1);
      i = close;
      continue;
    }
    sql += src[i];
  }
  return { sql, interpolations };
}

/** Extract SQL only from raw-query tags/calls, never from comments or prose. */
export function rawSqlSnippetsIn(src) {
  const out = [];
  const seen = new Set();
  const visit = (fragment, baseIndex = 0) => {
    const structure = jsCodeOnly(fragment, true);
    const tagged =
      /(?:\b[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\.\$(?:queryRaw|executeRaw)(?:Unsafe)?|\bPrisma\.sql)\s*(?:<[\s\S]{0,1000}?>)?\s*`/g;
    for (const match of structure.matchAll(tagged)) {
      const open = match.index + match[0].lastIndexOf('`');
      const parsed = templateBodyAt(fragment, open);
      const index = baseIndex + open + 1;
      const key = `${index}\0${parsed.sql}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push({ sql: parsed.sql, index });
      }
      for (const nested of parsed.interpolations)
        visit(nested.source, baseIndex + nested.index);
    }

    // PostgreSQL Pool/Client query() fixtures execute SQL too. Inspect only
    // actual call arguments; comments and strings containing calls are masked.
    const unsafe =
      /\b[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\.(?:\$(?:queryRawUnsafe|executeRawUnsafe)|query)\s*(?:<[\s\S]{0,1000}?>)?\s*\(/g;
    for (const match of structure.matchAll(unsafe)) {
      const literal = readStaticStringAt(
        fragment,
        match.index + match[0].length,
      );
      if (!literal) continue;
      const index = baseIndex + literal.start;
      const key = `${index}\0${literal.value}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ sql: literal.value, index });
    }
  };
  visit(src);
  return out;
}

/** SQL INSERT/UPDATE/DELETE/FROM/JOIN table references, qualifier optional. */
export function rawSqlTableRefsIn(sql) {
  const code = sqlCodeOnly(sql);
  const ctes = new Set();
  const cteRegex = new RegExp(
    String.raw`(?:\bWITH\s+(?:RECURSIVE\s+)?|,)\s*(${IDENTIFIER})(?:\s*\([^)]*\))?\s+AS\s+(?:(?:NOT\s+)?MATERIALIZED\s+)?\(`,
    'gi',
  );
  for (const match of code.matchAll(cteRegex)) {
    ctes.add(canonicalTableName(match[1]));
  }
  const refs = [];
  const tableRegex = new RegExp(
    String.raw`\b(INSERT\s+INTO|UPDATE|DELETE\s+FROM|FROM|JOIN)\s+(?:ONLY\s+)?(?:LATERAL\s+)?(${QUALIFIED_IDENTIFIER})`,
    'gi',
  );
  for (const match of code.matchAll(tableRegex)) {
    const name = canonicalTableName(match[2]);
    const before = code.slice(Math.max(0, match.index - 32), match.index);
    const whitespace = code
      .slice(match.index + match[0].length)
      .match(/^\s*/)?.[0].length;
    const next = code[match.index + match[0].length + (whitespace ?? 0)];
    if (
      !name ||
      ctes.has(name) ||
      SQL_NON_TABLE_WORDS.has(name.toLowerCase()) ||
      name.startsWith('information_schema.') ||
      /^pg_(?:catalog\.)?/.test(name) ||
      (/^UPDATE$/i.test(match[1]) && /\bFOR\s*$/i.test(before)) ||
      (/^FROM$/i.test(match[1]) && /\bDISTINCT\s*$/i.test(before)) ||
      // EXTRACT(field FROM source) names a date/time field, never a table
      // (a quoted field is already blanked by sqlCodeOnly).
      (/^FROM$/i.test(match[1]) &&
        /\bEXTRACT\s*\(\s*(?:[A-Za-z_]\w*\s*)?$/i.test(before)) ||
      (/^(?:FROM|JOIN)$/i.test(match[1]) && next === '(')
    )
      continue;
    const tail = code.slice(match.index + match[0].length);
    const explicitAlias = tail.match(
      new RegExp(String.raw`^\s+AS\s+(${IDENTIFIER})(?=\s|$)`, 'i'),
    );
    const implicitAlias = explicitAlias
      ? null
      : tail.match(new RegExp(String.raw`^\s+(${IDENTIFIER})(?=\s|$)`, 'i'));
    const aliasToken = explicitAlias?.[1] ?? implicitAlias?.[1] ?? '';
    const [parsedAlias = ''] = identifierParts(aliasToken);
    const alias =
      parsedAlias &&
      (explicitAlias || !SQL_ALIAS_TERMINATORS.has(parsedAlias.toLowerCase()))
        ? parsedAlias
        : identifierParts(match[2]).at(-1) ?? '';
    refs.push({ name, alias, index: match.index });
  }
  return refs;
}

export function tableRefsIn(src, models) {
  const refs = [...prismaTableRefsIn(src, models)];
  for (const snippet of rawSqlSnippetsIn(src)) {
    for (const ref of rawSqlTableRefsIn(snippet.sql)) {
      refs.push({ ...ref, index: snippet.index + ref.index });
    }
  }
  return refs;
}

/** Resolve the balanced Prisma call without letting comments close it early. */
function callBodyAt(src, open) {
  let depth = 0;
  let quote = '';
  let lineComment = false;
  let blockComment = false;
  for (let i = open; i < src.length; i += 1) {
    const char = src[i];
    const next = src[i + 1];
    if (lineComment) {
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      if (char === '*' && next === '/') {
        blockComment = false;
        i += 1;
      }
      continue;
    }
    if (quote) {
      if (char === '\\') {
        i += 1;
        continue;
      }
      if (char === quote) quote = '';
      continue;
    }
    if (char === '/' && next === '/') {
      lineComment = true;
      i += 1;
      continue;
    }
    if (char === '/' && next === '*') {
      blockComment = true;
      i += 1;
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      continue;
    }
    if (char === '(') depth += 1;
    if (char === ')') {
      depth -= 1;
      if (depth === 0) return src.slice(open + 1, i);
    }
  }
  return src.slice(open + 1);
}

/** Mask JS comments/literal bodies without moving syntactic offsets. */
function jsCodeOnly(src, keepStringDelimiters = false) {
  const chars = [...src];
  let i = 0;
  const blank = (start, end) => {
    for (let j = start; j < end; j += 1) {
      if (chars[j] !== '\n' && chars[j] !== '\r') chars[j] = ' ';
    }
  };
  while (i < chars.length) {
    if (chars[i] === '/' && chars[i + 1] === '/') {
      const start = i;
      i += 2;
      while (i < chars.length && chars[i] !== '\n') i += 1;
      blank(start, i);
      continue;
    }
    if (chars[i] === '/' && chars[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < chars.length && !(chars[i] === '*' && chars[i + 1] === '/'))
        i += 1;
      i = Math.min(chars.length, i + 2);
      blank(start, i);
      continue;
    }
    if (chars[i] === "'" || chars[i] === '"' || chars[i] === '`') {
      const start = i;
      const quote = chars[i];
      i += 1;
      while (i < chars.length) {
        if (chars[i] === '\\') {
          i += 2;
          continue;
        }
        if (chars[i] === quote) {
          i += 1;
          break;
        }
        i += 1;
      }
      blank(
        keepStringDelimiters ? start + 1 : start,
        i - (keepStringDelimiters ? 1 : 0),
      );
      continue;
    }
    i += 1;
  }
  return chars.join('');
}

/** Mask comments but retain real code and static-string assertions. */
function jsCommentsOnly(src) {
  const chars = [...src];
  let i = 0;
  const blank = (start, end) => {
    for (let j = start; j < end; j += 1) {
      if (chars[j] !== '\n' && chars[j] !== '\r') chars[j] = ' ';
    }
  };
  while (i < chars.length) {
    if (chars[i] === "'" || chars[i] === '"' || chars[i] === '`') {
      i = skipJsQuoted(src, i) + 1;
      continue;
    }
    if (chars[i] === '/' && chars[i + 1] === '/') {
      const start = i;
      i += 2;
      while (i < chars.length && chars[i] !== '\n') i += 1;
      blank(start, i);
      continue;
    }
    if (chars[i] === '/' && chars[i + 1] === '*') {
      const start = i;
      i += 2;
      while (i < chars.length && !(chars[i] === '*' && chars[i + 1] === '/'))
        i += 1;
      i = Math.min(chars.length, i + 2);
      blank(start, i);
      continue;
    }
    i += 1;
  }
  return chars.join('');
}

function escapedRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function objectPropertyRefsIn(value, columns, offset = 0) {
  const code = jsCodeOnly(value);
  const refs = [];
  for (const column of columns) {
    const escaped = escapedRegex(column);
    const regex = new RegExp(
      String.raw`(?:^|[,{}])\s*(${escaped})\s*(?=[:,}])`,
      'g',
    );
    const match = regex.exec(code);
    if (match)
      refs.push({
        column,
        index: offset + match.index + match[0].indexOf(column),
      });
  }
  return refs;
}

function topLevelObjectKeys(value) {
  const code = jsCodeOnly(value);
  const open = code.indexOf('{');
  if (open === -1) return new Set();
  const keys = new Set();
  let depth = 0;
  for (let i = open; i < code.length; i += 1) {
    if (code[i] === '{') {
      depth += 1;
      continue;
    }
    if (code[i] === '}' && --depth === 0) break;
    if (depth !== 1 || !/[A-Za-z_]/.test(code[i])) continue;
    const match = code.slice(i).match(/^([A-Za-z_][A-Za-z0-9_]*)\s*:/);
    if (!match) continue;
    keys.add(match[1]);
    i += match[0].length - 1;
  }
  return keys;
}

function scopedTypedInputRefsIn(src, models, activeModels) {
  const code = jsCodeOnly(src);
  const refs = [];
  for (const delegate of activeModels) {
    const model = models.get(delegate);
    const typeRegex = new RegExp(
      `\\bPrisma\\.${escapedRegex(delegate)}(?:Unchecked)?(?:Create|Update|Upsert|Where)Input\\b`,
      'g',
    );
    for (const match of code.matchAll(typeRegex)) {
      const tailStart = match.index + match[0].length;
      const openOffset = code.slice(tailStart, tailStart + 1_000).indexOf('{');
      if (openOffset === -1) continue;
      const open = tailStart + openOffset;
      const close = matchingJsBrace(code, open);
      if (close === -1) continue;
      refs.push(
        ...objectPropertyRefsIn(
          src.slice(open, close + 1),
          model.columns,
          open,
        ).map(({ column, index }) => ({
          name: canonicalColumnName(model.table, column),
          index,
        })),
      );
    }
  }
  return refs;
}

function returnsRowsByDefault(method) {
  return (
    method.startsWith('find') ||
    /^(?:create|update|upsert|delete|createManyAndReturn|updateManyAndReturn)$/.test(
      method,
    )
  );
}

/**
 * Resolve physical scalar dependencies from Prisma calls, typed input builders
 * and raw SQL. A row-returning Prisma call without select/omit reads every
 * scalar field, so a newly generated desired-schema field can fail even when
 * its name is absent from the call (INV-CONTRACT-008 / INV-VERIFY-011).
 */
export function columnRefsIn(src, models, tableRefs) {
  const refs = [];
  const seen = new Set();
  const add = (name, index) => {
    if (!name || seen.has(name)) return;
    seen.add(name);
    refs.push({ name, index });
  };
  const activeModels = new Set();
  for (const ref of tableRefs) {
    if (!ref.model) continue;
    activeModels.add(ref.model);
    const model = models.get(ref.model);
    const rawBody = callBodyAt(src, ref.open);
    const topKeys = topLevelObjectKeys(rawBody);
    for (const field of objectPropertyRefsIn(
      rawBody,
      model.columns,
      ref.open + 1,
    ))
      add(canonicalColumnName(model.table, field.column), field.index);
    if (
      returnsRowsByDefault(ref.method) &&
      !topKeys.has('select') &&
      !topKeys.has('omit')
    ) {
      for (const column of model.columns)
        add(canonicalColumnName(model.table, column), ref.index);
    }
  }

  for (const ref of scopedTypedInputRefsIn(src, models, activeModels))
    add(ref.name, ref.index);

  const modelsByTable = new Map(
    [...models.values()].map((model) => [model.table, model]),
  );
  for (const snippet of rawSqlSnippetsIn(src)) {
    const sqlTables = rawSqlTableRefsIn(snippet.sql);
    const code = sqlCodeOnly(snippet.sql);
    for (const tableRef of sqlTables) {
      const model = modelsByTable.get(tableRef.name);
      if (!model) continue;
      for (const column of model.columns) {
        const quotedAlias = escapedRegex(tableRef.alias);
        const quotedColumn = escapedRegex(column);
        const qualified = new RegExp(
          `(?:"${quotedAlias}"|\\b${quotedAlias}\\b)\\s*\\.\\s*` +
            `(?:"${quotedColumn}"|\\b${quotedColumn}\\b)`,
          'i',
        ).exec(code);
        if (qualified) {
          add(
            canonicalColumnName(model.table, column),
            snippet.index + qualified.index,
          );
          continue;
        }
        const unqualified = new RegExp(
          `"${quotedColumn}"|\\b${quotedColumn}\\b`,
          'gi',
        );
        for (const match of code.matchAll(unqualified)) {
          const prefix = code.slice(0, match.index).match(/\S\s*$/)?.[0].trim();
          if (prefix === '.') continue;
          add(
            canonicalColumnName(model.table, column),
            snippet.index + match.index,
          );
          break;
        }
      }
    }
  }
  return refs;
}

function assessmentPrismaProxyIsGuarded(sources) {
  const files = new Map(sources.map(({ file, source }) => [file, source]));
  const helper = jsCommentsOnly(
    files.get('backend/src/assessments/assessment-soft-delete.proxy.ts') ?? '',
  );
  const service = jsCommentsOnly(files.get('backend/src/prisma/prisma.service.ts') ?? '');
  return (
    /import\s*{\s*PENDING_MIGRATION\s*,\s*requireAppliedSchema\s*,?\s*}\s*from\s*['"]\.\.\/common\/pending-schema\.helper['"]/.test(
      helper,
    ) &&
    /return\s+requireAppliedSchema\s*\(/.test(helper) &&
    /PENDING_MIGRATION\.ASSESSMENT_SOFT_DELETE/.test(helper) &&
    /deleted_at\s*:\s*null/.test(helper) &&
    /if\s*\(WHERE_OPERATIONS\.has\(methodName\)\)\s*\{\s*const first(?::\s*unknown)? = scopedArgs\[0\] \?\? \{\}/.test(
      helper,
    ) &&
    /scopedArgs\[0\]\s*=\s*nextArgs/.test(helper) &&
    /UNSUPPORTED_OPERATIONS\s*=\s*new Set\(\[\s*['"]upsert['"]\s*\]\)/.test(helper) &&
    /UNSUPPORTED_OPERATIONS\.has\(operation\)\s*\)\s*\{\s*return\s+Promise\.reject\s*\(/.test(helper) &&
    /operation\s*===\s*['"]deleteMany['"]/.test(helper) &&
    /applyAssessmentSoftDelete\s*\(this\)/.test(service)
  );
}

export function validateBaseline(value) {
  if (!value || Array.isArray(value) || typeof value !== 'object') return false;
  if (
    Object.keys(value).sort().join('\0') !==
    [...BASELINE_KEYS].sort().join('\0')
  )
    return false;
  const formats = {
    rpcs: /^[A-Za-z_][A-Za-z0-9_]*$/,
    tables: /^(?:[A-Za-z_][A-Za-z0-9_]*\.)?[A-Za-z_][A-Za-z0-9_]*$/,
    columns:
      /^(?:(?:[A-Za-z_][A-Za-z0-9_]*)\.)?[A-Za-z_][A-Za-z0-9_]*\.[A-Za-z_][A-Za-z0-9_]*$/,
  };
  return BASELINE_KEYS.every((key) => {
    const entries = value[key];
    return (
      Array.isArray(entries) &&
      entries.every(
        (entry) => typeof entry === 'string' && formats[key].test(entry),
      ) &&
      new Set(entries).size === entries.length &&
      entries.every((entry, index) => index === 0 || entries[index - 1] < entry)
    );
  });
}

/**
 * INV-CONTRACT-008: a spec may model desired post-migration behavior, but it must
 * say so in source and in an actual Jest title. Comments cannot spoof either
 * the fixture reference or visible label; stale markers fail closed.
 */
function jestTitlesIn(src) {
  const filename = 'pending-fixture.ts';
  const file = ts.createSourceFile(filename, src, ts.ScriptTarget.Latest, true);
  const options = { noLib: true, noResolve: true };
  const program = ts.createProgram([filename], options, {
    ...ts.createCompilerHost(options),
    getSourceFile: (name) => (name === filename ? file : undefined),
    fileExists: (name) => name === filename,
    readFile: (name) => (name === filename ? src : undefined),
  });
  const checker = program.getTypeChecker();
  const unwrapped = (node) => {
    while (
      ts.isParenthesizedExpression(node) ||
      ts.isAsExpression(node) ||
      ts.isNonNullExpression(node)
    )
      node = node.expression;
    return node;
  };
  const undefinedValue = (node) =>
    ts.isIdentifier(node) &&
    node.text === 'undefined' &&
    !checker.getSymbolAtLocation(node)?.declarations?.length;
  function calleeKinds(value, visited = new Set()) {
    const node = unwrapped(value);
    if (visited.has(node)) return new Set(['other']);
    const next = new Set([...visited, node]);
    if (ts.isConditionalExpression(node)) {
      return new Set([
        ...calleeKinds(node.whenTrue, next),
        ...calleeKinds(node.whenFalse, next),
      ]);
    }
    if (ts.isArrowFunction(node)) {
      const body = unwrapped(node.body);
      return new Set([
        undefinedValue(body) ||
        (ts.isBlock(body) && body.statements.length === 0)
          ? 'noop'
          : 'other',
      ]);
    }
    if (
      ts.isPropertyAccessExpression(node) &&
      ['skip', 'only', 'todo'].includes(node.name.text)
    )
      return calleeKinds(node.expression, next);
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      node.expression.name.text === 'each'
    )
      return calleeKinds(node.expression.expression, next);
    if (!ts.isIdentifier(node)) return new Set(['other']);
    const declarations = checker.getSymbolAtLocation(node)?.declarations ?? [];
    if (!declarations.length)
      return new Set([
        ['describe', 'it', 'test'].includes(node.text) ? 'jest' : 'other',
      ]);
    if (declarations.length !== 1) return new Set(['other']);
    const declaration = declarations[0];
    if (
      ts.isVariableDeclaration(declaration) &&
      declaration.initializer &&
      ts.isVariableDeclarationList(declaration.parent) &&
      declaration.parent.flags & ts.NodeFlags.Const
    )
      return calleeKinds(declaration.initializer, next);
    if (ts.isImportSpecifier(declaration)) {
      const imported = declaration.propertyName?.text ?? declaration.name.text;
      const module = declaration.parent.parent.parent.moduleSpecifier;
      if (
        ts.isStringLiteral(module) &&
        module.text === '@jest/globals' &&
        ['describe', 'it', 'test'].includes(imported)
      )
        return new Set(['jest']);
    }
    return new Set(['other']);
  }
  const titles = [];
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      node.arguments[0] &&
      ts.isStringLiteralLike(node.arguments[0])
    ) {
      const kinds = calleeKinds(node.expression);
      if (kinds.has('jest') && !kinds.has('other'))
        titles.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  }
  visit(file);
  return titles;
}

export function pendingFixtureIssues(src, missingTables) {
  const issues = [];
  const markers = new Map();
  const markerRegex =
    /PENDING-MIGRATION-COVERAGE:\s*((?:[a-z_][a-z0-9_]*\.)?[a-z_][a-z0-9_]*)\s*@\s*([0-9]{14}_[A-Za-z0-9_]+\.sql)/g;
  for (const match of src.matchAll(markerRegex))
    markers.set(match[1], match[2]);
  const fixtureSource = src
    .replace(/^.*PENDING-MIGRATION-COVERAGE:.*$/gm, '')
    .replace(
      /\[PENDING MIGRATION — NOT DEPLOYED: (?:[a-z_][a-z0-9_]*\.)?[a-z_][a-z0-9_]*\]/g,
      '',
    );
  const fixtureCode = jsCodeOnly(fixtureSource);
  const fixtureAssertions = jsCommentsOnly(fixtureSource);
  let visibleTitles;
  for (const [table, migration] of missingTables) {
    const tableRegex = new RegExp(
      `(?:^|[^A-Za-z0-9_])${escapedRegex(table)}(?:$|[^A-Za-z0-9_])`,
    );
    const assertionRegex = new RegExp(
      `\\.(?:toContain|includes)\\(\\s*['\"]${escapedRegex(table)}['\"]`,
    );
    const rawReference = rawSqlSnippetsIn(fixtureSource).some((snippet) =>
      rawSqlTableRefsIn(snippet.sql).some((ref) => ref.name === table),
    );
    const actualReference =
      tableRegex.test(fixtureCode) ||
      assertionRegex.test(fixtureAssertions) ||
      rawReference;
    if (!actualReference) continue;
    if (markers.get(table) !== migration) {
      issues.push(
        `missing marker PENDING-MIGRATION-COVERAGE: ${table} @ ${migration}`,
      );
    }
    const label = `[PENDING MIGRATION — NOT DEPLOYED: ${table}]`;
    visibleTitles ??= new Set(jestTitlesIn(src));
    if (![...visibleTitles].some((title) => title.includes(label))) {
      issues.push(`missing Jest test/describe label for ${table}`);
    }
  }
  for (const [table] of markers) {
    const tableRegex = new RegExp(
      `(?:^|[^A-Za-z0-9_])${escapedRegex(table)}(?:$|[^A-Za-z0-9_])`,
    );
    const assertionRegex = new RegExp(
      `\\.(?:toContain|includes)\\(\\s*['\"]${escapedRegex(table)}['\"]`,
    );
    const rawReference = rawSqlSnippetsIn(fixtureSource).some((snippet) =>
      rawSqlTableRefsIn(snippet.sql).some((ref) => ref.name === table),
    );
    if (!missingTables.has(table)) {
      issues.push(`stale marker for applied table ${table}`);
    } else if (
      !tableRegex.test(fixtureCode) &&
      !assertionRegex.test(fixtureAssertions) &&
      !rawReference
    ) {
      issues.push(`stale marker with no fixture reference for ${table}`);
    }
  }
  return issues;
}

export function isScannedSourceName(name) {
  return (
    /\.(ts|tsx|js|mjs)$/.test(name) &&
    !/(?:_test|\.(?:spec|test))\.[tj]sx?$/.test(name)
  );
}

function walk(dir, acc, includeTests = false) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === 'node_modules' || name === 'dist') continue;
      walk(path, acc, includeTests);
    } else if (
      includeTests
        ? /\.(?:spec|test)\.[tj]sx?$/.test(name)
        : isScannedSourceName(name)
    ) {
      acc.push(path);
    }
  }
  return acc;
}

function lineAt(source, index) {
  return source.slice(0, index).split('\n').length;
}

const SELFTEST = [
  {
    name: 'LEDGER MODE: default applies the whole chain, --prod-ledger stops at APPLIED_THROUGH (OWNER-2026-11-08-LOCAL)',
    run: () => {
      const all = buildAppliedDdl(ledgerHead([]));
      const prod = buildAppliedDdl(ledgerHead(['--prod-ledger']));
      const newest = readdirSync(PENDING_DIR).filter((f) => f.endsWith('.sql')).sort().pop();
      return (
        ledgerHead([]) === LOCAL_CHAIN_HEAD &&
        ledgerHead(['--prod-ledger']) === APPLIED_THROUGH &&
        all.count > prod.count &&
        all.text.includes(`-- ─── ${newest} ───`) &&
        !prod.text.includes(`-- ─── ${newest} ───`)
      );
    },
  },
  {
    name: 'LEDGER MODE: the dynamic updated_at DO-block backfill is an applied column in both modes',
    run: () => {
      const sql =
        `CREATE TABLE public.t (id int, created_at timestamptz);\n` +
        `DO $$ BEGIN FOR r IN SELECT table_name FROM information_schema.columns WHERE column_name = 'created_at' LOOP ` +
        `EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ', r); END LOOP; END; $$;\n` +
        `CREATE TABLE public.late (id int, created_at timestamptz);`;
      const added = backfilledColumnsFor(sql, (text) => definedSchemaIn(text));
      return added.has('t.updated_at') && !added.has('late.updated_at');
    },
  },
  {
    name: 'rpc names are found in every quote style at their own positions',
    run: () => {
      const refs = rpcRefsIn(`a.rpc("one", x); b.rpc('two'); c.rpc(\`three\`)`);
      return (
        refs.map(({ name }) => name).join(',') === 'one,two,three' &&
        refs[1].index > refs[0].index
      );
    },
  },
  {
    name: 'RPC scan ignores non-literals, comments, and string prose',
    run: () =>
      rpcNamesIn(
        `client.rpc(fnName, args); // client.rpc('comment_only')\nconst note = "client.rpc('prose_only')"; client.rpc('real_call');`,
      ).join(',') === 'real_call',
  },
  {
    name: 'raw SQL resolves only catalogued custom database functions',
    run: () => {
      const refs = rawSqlFunctionRefsIn(
        `const rows = await tx.$queryRaw\`SELECT public.future_proof(id), COALESCE(value, 0) FROM widgets\`;`,
        new Set(['future_proof']),
      );
      return refs.map(({ name }) => name).join(',') === 'future_proof';
    },
  },
  {
    name: 'dynamic RPC constants cannot hide a catalogued dependency',
    run: () => {
      const refs = dynamicRpcFunctionRefsIn(
        `const MATERIALIZE = 'future_materialization';\n// const SPOOF = 'comment_only';\nclient.rpc(MATERIALIZE, args);`,
        new Set(['future_materialization', 'comment_only']),
      );
      return refs.map(({ name }) => name).join(',') === 'future_materialization';
    },
  },
  {
    name: 'CREATE FUNCTION accepts optional schema and quoting',
    run: () => {
      const defined = definedFunctionsIn(
        'CREATE FUNCTION public.alpha() RETURNS void;\nCREATE OR REPLACE FUNCTION "Gamma" (x int) RETURNS int;',
      );
      return defined.has('alpha') && defined.has('Gamma');
    },
  },
  {
    name: 'comments, calls, and dollar-quoted bodies are not DDL definitions',
    run: () =>
      definedFunctionsIn(
        '-- CREATE FUNCTION fake()\nSELECT alpha(); DO $$ CREATE FUNCTION hidden() $$;',
      ).size === 0,
  },
  {
    name: 'CREATE TABLE parses qualified/unqualified quoted forms and columns',
    run: () => {
      const schema = definedSchemaIn(
        'CREATE TABLE IF NOT EXISTS "public"."alpha" ("id" uuid, value text, CONSTRAINT alpha_pk PRIMARY KEY (id));\nCREATE TABLE beta (code text);',
      );
      return (
        schema.tables.has('alpha') &&
        schema.tables.has('beta') &&
        schema.columns.has('alpha.id') &&
        schema.columns.has('alpha.value') &&
        !schema.columns.has('alpha.CONSTRAINT')
      );
    },
  },
  {
    name: 'ALTER/DO/DROP parse grammar variants as ordered schema state',
    run: () => {
      const schema = definedSchemaIn(
        'CREATE TABLE public.alpha (id uuid, second_col int);\nALTER TABLE IF EXISTS ONLY public.alpha ADD COLUMN IF NOT EXISTS first_col text, DROP second_col, ADD CONSTRAINT alpha_check CHECK (id IS NOT NULL);\nDO $$ BEGIN CREATE TABLE "beta" ("third_col" text); END $$;\nALTER TABLE beta RENAME COLUMN third_col TO final_col;\nCREATE TABLE gone (id uuid); DROP TABLE IF EXISTS gone;',
      );
      return (
        schema.tables.has('alpha') &&
        schema.tables.has('beta') &&
        !schema.tables.has('gone') &&
        schema.columns.has('alpha.first_col') &&
        !schema.columns.has('alpha.second_col') &&
        !schema.columns.has('beta.third_col') &&
        schema.columns.has('beta.final_col') &&
        !schema.columns.has('alpha.constraint')
      );
    },
  },
  {
    name: 'Prisma aliases resolve while dollar and non-model helpers are excluded',
    run: () => {
      const models = prismaModelsIn(`
        model auth_users { id String @id
          @@map("users")
          @@schema("auth")
        }
        model widgets { id String @id
          label String @map("display_label")
          @@schema("public")
        }
      `);
      const refs = prismaTableRefsIn(
        'this.prisma.auth_users.findFirst(); prisma.widgets.createMany(); tx.widgets.updateMany(); client.widgets.findMany(); this.db.widgets.count(); prisma.$transaction(); prisma.$queryRaw(); prisma.child.findMany(); // prisma.widgets.findMany();\nconst prose = "prisma.widgets.findMany()";',
        models,
      );
      return (
        refs.map(({ name }) => name).join(',') ===
          'auth.users,widgets,widgets,widgets,widgets' &&
        models.get('widgets').columns.has('display_label')
      );
    },
  },
  {
    name: 'raw SQL finds INSERT/UPDATE/DELETE/FROM/JOIN with optional public',
    run: () => {
      const refs = rawSqlTableRefsIn(`
        INSERT INTO public.alpha(id) VALUES (1);
        UPDATE "beta" SET id = 2;
        DELETE FROM public.gamma WHERE id = 3;
        SELECT * FROM delta JOIN "public"."epsilon" ON true;
      `).map(({ name }) => name);
      return refs.join(',') === 'alpha,beta,gamma,delta,epsilon';
    },
  },
  {
    name: 'raw SQL EXTRACT(field FROM column) is not a table, a real FROM after it still is',
    run: () => {
      const refs = rawSqlTableRefsIn(`
        UPDATE public.alpha SET v = 1
         WHERE floor(extract(epoch FROM updated_at) * 1000)::bigint = 2
           AND EXTRACT( 'year' FROM created_at) = 3
        RETURNING (SELECT EXTRACT(epoch FROM b.at) FROM beta b);
      `).map(({ name }) => name);
      return refs.join(',') === 'alpha,beta';
    },
  },
  {
    name: 'raw SQL follows aliased clients and nested Prisma.sql fragments',
    run: () => {
      const src =
        'client.$queryRaw`SELECT * FROM public.alpha ${Prisma.sql`JOIN beta ON true`} JOIN gamma ON true`';
      const refs = new Set(tableRefsIn(src, new Map()).map(({ name }) => name));
      return refs.has('alpha') && refs.has('beta') && refs.has('gamma');
    },
  },
  {
    name: 'raw SQL ignores CTEs, functions, comments, and prose outside raw tags',
    run: () => {
      const src = `// SELECT * FROM invented\nconst note = "UPDATE prose";\nconst rows = await tx.$queryRaw\`WITH chosen AS (SELECT * FROM public.real_table) SELECT * FROM chosen CROSS JOIN LATERAL jsonb_array_elements(data) item JOIN jsonb_each(data) pair ON true\`;`;
      const refs = tableRefsIn(src, new Map()).map(({ name }) => name);
      return refs.join(',') === 'real_table';
    },
  },
  {
    name: 'raw SQL column ownership follows aliases instead of every joined table',
    run: () => {
      const models = prismaModelsIn(`
        model invoices {
          id String @id
          created_at DateTime
          updated_at DateTime
        }
        model invoice_items {
          id String @id
          created_at DateTime
          updated_at DateTime
        }
      `);
      const src = `const rows = await tx.$queryRaw\`
        SELECT i.updated_at, item.created_at
        FROM invoices AS i
        LEFT JOIN invoice_items item ON item.invoice_id = i.id
      \`;`;
      const tables = tableRefsIn(src, models);
      const columns = new Set(
        columnRefsIn(src, models, tables).map(({ name }) => name),
      );
      return (
        columns.has('invoices.updated_at') &&
        columns.has('invoice_items.created_at') &&
        !columns.has('invoice_items.updated_at') &&
        !columns.has('invoices.created_at')
      );
    },
  },
  {
    name: 'Prisma column refs stay inside calls and typed input builders',
    run: () => {
      const models = prismaModelsIn(`
        model widgets { id String @id
          pending_value Int
          comment_only Int
          built_value Int
          @@schema("public")
        }
      `);
      const src = `
        prisma.widgets.updateMany({ data: { pending_value: 1 } });
        // comment_only is deliberately not queried.
        const build = (): Prisma.widgetsUncheckedCreateInput => ({ built_value: 2, id: "x", pending_value: 1 });
      `;
      const tables = prismaTableRefsIn(src, models);
      const columns = columnRefsIn(src, models, tables).map(({ name }) => name);
      return (
        columns.includes('widgets.pending_value') &&
        columns.includes('widgets.built_value') &&
        !columns.includes('widgets.comment_only')
      );
    },
  },
  {
    name: 'classifier catches missing table, implicit projection, and no-migration column',
    run: () => {
      const models = prismaModelsIn(`
        model widgets {
          id String @id
          pending_value Int
          no_migration Int
        }
        model future_rows {
          id String @id
        }
      `);
      const source = `
        client.rpc('future_rpc');
        prisma.widgets.findMany();
        prisma.future_rows.create({ data: { id: 'x' } });
      `;
      const missing = classifyDependencies({
        sources: [{ file: 'fixture.ts', source }],
        models,
        appliedFunctions: new Set(),
        appliedSchema: {
          tables: new Set(['widgets']),
          columns: new Set(['widgets.id']),
        },
      });
      const names = dependencyNames(missing);
      const declared = {
        rpcs: ['future_rpc'],
        tables: ['future_rows'],
        columns: ['widgets.no_migration', 'widgets.pending_value'],
      };
      const declaredChanges = compareBaseline(names, declared);
      const undeclaredChanges = compareBaseline(names, {
        ...declared,
        columns: ['widgets.pending_value'],
      });
      const resolved = classifyDependencies({
        sources: [{ file: 'fixture.ts', source }],
        models,
        appliedFunctions: new Set(['future_rpc']),
        appliedSchema: {
          tables: new Set(['future_rows', 'widgets']),
          columns: new Set([
            'future_rows.id',
            'widgets.id',
            'widgets.no_migration',
            'widgets.pending_value',
          ]),
        },
      });
      return (
        names.rpcs.join(',') === 'future_rpc' &&
        names.tables.join(',') === 'future_rows' &&
        names.columns.join(',') ===
          'widgets.no_migration,widgets.pending_value' &&
        BASELINE_KEYS.every((key) => declaredChanges[key].added.length === 0) &&
        undeclaredChanges.columns.added.join(',') === 'widgets.no_migration' &&
        BASELINE_KEYS.every((key) => resolved[key].size === 0)
      );
    },
  },
  {
    name: 'classifier wires raw SQL and constant-indirected function dependencies',
    run: () => {
      const missing = classifyDependencies({
        sources: [
          {
            file: 'functions.ts',
            source:
              `const RPC = 'future_indirect'; client.rpc(RPC, {});\n` +
              `tx.$queryRaw\`SELECT public.future_raw()\`;`,
          },
        ],
        models: new Map(),
        appliedFunctions: new Set(),
        knownFunctions: new Set(['future_indirect', 'future_raw']),
        appliedSchema: { tables: new Set(), columns: new Set() },
      });
      return (
        dependencyNames(missing).rpcs.join(',') ===
        'future_indirect,future_raw'
      );
    },
  },
  {
    name: 'classifier accepts only the canonical fail-closed pending-schema boundary',
    run: () => {
      const models = prismaModelsIn(`
        model widgets {
          id String @id
          pending_value Int
        }
        model future_rows {
          id String @id
        }
      `);
      const appliedSchema = {
        tables: new Set(['widgets']),
        columns: new Set(['widgets.id']),
      };
      const real = classifyDependencies({
        sources: [
          {
            file: 'backend/src/finance/guarded.ts',
            source:
              `import { requireAppliedSchema } from '../common/pending-schema.helper';\n` +
              `requireAppliedSchema('feature', 'pending.sql', () => ` +
              `tx.$queryRaw\`SELECT public.future_proof()\`; ` +
              `prisma.future_rows.create({ data: { id: 'x' } }));`,
          },
          {
            file: 'supabase/functions/_shared/edge-guarded.ts',
            source:
              `import { requireAppliedSchema } from './pending-schema.ts';\n` +
              `requireAppliedSchema('feature', 'pending.sql', () => ` +
              `client.rpc('future_rpc', {}));`,
          },
        ],
        models,
        appliedFunctions: new Set(),
        knownFunctions: new Set(['future_proof', 'future_rpc']),
        appliedSchema,
      });
      const spoof = classifyDependencies({
        sources: [
          {
            file: 'backend/src/finance/spoof.ts',
            source:
              `// import { requireAppliedSchema } from '../common/pending-schema.helper';\n` +
              `const requireAppliedSchema = (_a, _b, run) => run();\n` +
              `requireAppliedSchema('feature', 'pending.sql', () => ` +
              `prisma.widgets.findMany());`,
          },
          {
            file: 'backend/src/finance/wrong-import.ts',
            source:
              `import { requireAppliedSchema } from './pending-schema.helper';\n` +
              `requireAppliedSchema('feature', 'pending.sql', () => ` +
              `tx.$queryRaw\`SELECT public.future_proof()\`);`,
          },
        ],
        models,
        appliedFunctions: new Set(),
        knownFunctions: new Set(['future_proof']),
        appliedSchema,
      });
      const sibling = classifyDependencies({
        sources: [
          {
            file: 'supabase/functions/_shared/edge-sibling.ts',
            source:
              `import { requireAppliedSchema } from './pending-schema.ts';\n` +
              `requireAppliedSchema('feature', 'pending.sql', () => ` +
              `client.rpc('future_rpc', {}));\n` +
              `client.rpc('future_sibling', {});`,
          },
        ],
        models,
        appliedFunctions: new Set(),
        knownFunctions: new Set(['future_rpc', 'future_sibling']),
        appliedSchema,
      });
      return (
        dependencyNames(real).rpcs.length === 0 &&
        dependencyNames(real).tables.length === 0 &&
        dependencyNames(spoof).rpcs.join(',') === 'future_proof' &&
        dependencyNames(spoof).columns.join(',') ===
          'widgets.pending_value' &&
        dependencyNames(sibling).rpcs.join(',') === 'future_sibling'
      );
    },
  },
  {
    name: 'assessment proxy is a canonical pending-schema guard for its delegate calls',
    run: () => {
      const helper = readFileSync(
        'backend/src/assessments/assessment-soft-delete.proxy.ts',
        'utf8',
      );
      const service = readFileSync('backend/src/prisma/prisma.service.ts', 'utf8');
      const models = prismaModelsIn(`
        model assessments {
          id String @id
          deleted_at DateTime?
        }
      `);
      const migration = readFileSync(
        'supabase/migrations/20261018020000_assessment_soft_delete.sql',
        'utf8',
      );
      const classified = classifyDependencies({
        sources: [
          {
            file: 'backend/src/assessments/example.ts',
            source:
              `import { requireAssessmentSoftDeleteSchema } from './assessment-soft-delete.proxy';\n` +
              `requireAssessmentSoftDeleteSchema(() => prisma.assessments.findMany({}));`,
          },
        ],
        models,
        appliedFunctions: new Set(),
        appliedSchema: {
          tables: new Set(['assessments']),
          columns: new Set(['assessments.id']),
        },
      });
      const proxySources = [
        {
          file: 'backend/src/assessments/assessment-soft-delete.proxy.ts',
          source: helper,
        },
        { file: 'backend/src/prisma/prisma.service.ts', source: service },
        {
          file: 'backend/src/assessments/query.ts',
          source: 'prisma.assessments.findMany();',
        },
      ];
      const proxyClassified = classifyDependencies({
        sources: proxySources,
        models,
        appliedFunctions: new Set(),
        appliedSchema: {
          tables: new Set(['assessments']),
          columns: new Set(['assessments.id']),
        },
      });
      const unwrappedProxyClassified = classifyDependencies({
        sources: [
          proxySources[0],
          {
            ...proxySources[1],
            source: service.replace(
              'return applyAssessmentSoftDelete(this);',
              'return this;',
            ),
          },
          proxySources[2],
        ],
        models,
        appliedFunctions: new Set(),
        appliedSchema: {
          tables: new Set(['assessments']),
          columns: new Set(['assessments.id']),
        },
      });
      const unproxiedBareClassified = classifyDependencies({
        sources: [
          {
            file: 'backend/src/prisma/prisma.service.ts',
            source: 'export class PrismaService extends PrismaClient {}',
          },
          {
            file: 'backend/src/assessments/query.ts',
            source:
              'const bare = new PrismaClient(); bare.assessments.findMany();',
          },
        ],
        models,
        appliedFunctions: new Set(),
        appliedSchema: {
          tables: new Set(['assessments']),
          columns: new Set(['assessments.id']),
        },
      });
      return (
        helper.includes('import {\n  PENDING_MIGRATION,\n  requireAppliedSchema,') &&
        helper.includes('return requireAppliedSchema(') &&
        helper.includes('deleted_at: null') &&
        helper.includes("operation === 'deleteMany'") &&
        service.includes('return applyAssessmentSoftDelete(this);') &&
        dependencyNames(classified).columns.length === 0 &&
        migration.includes('ADD COLUMN IF NOT EXISTS deleted_at') &&
        dependencyNames(proxyClassified).columns.length === 0 &&
        dependencyNames(unwrappedProxyClassified).columns.join(',') ===
          'assessments.deleted_at' &&
        dependencyNames(unproxiedBareClassified).columns.join(',') ===
          'assessments.deleted_at'
      );
    },
  },
  {
    name: 'legacy, malformed, duplicate, and unsorted baselines are rejected',
    run: () =>
      !validateBaseline(['old_shape']) &&
      !validateBaseline({ rpcs: [], tables: [] }) &&
      !validateBaseline({ rpcs: ['b', 'a'], tables: [], columns: [] }) &&
      !validateBaseline({ rpcs: ['a', 'a'], tables: [], columns: [] }) &&
      validateBaseline({
        rpcs: ['alpha'],
        tables: ['widgets'],
        columns: ['widgets.id'],
      }),
  },
  {
    name: 'driver query fixtures require truthful pending markers and executable titles',
    run: () => {
      const pending = new Map([['future_rows', '20260817000000_future.sql']]);
      const marker =
        '// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql';
      const title =
        "describe('contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]', () => {});";
      const queries = [
        "await pool.query('SELECT * FROM future_rows WHERE id=$1', [id]);",
        'await client.query("UPDATE public.future_rows SET value=$1", [value]);',
        'await pool.query(`INSERT INTO "public"."future_rows" (id) VALUES ($1)`, [id]);',
        "await client.query<Row>('DELETE FROM future_rows WHERE id=$1', [id]);",
      ];
      return queries.every(
        (query) =>
          pendingFixtureIssues(`${marker}\n${title}\n${query}`, pending)
            .length === 0 &&
          pendingFixtureIssues(`${title}\n${query}`, pending).some((issue) =>
            issue.includes('missing marker'),
          ) &&
          pendingFixtureIssues(`${marker}\n${query}`, pending).some((issue) =>
            issue.includes('missing Jest'),
          ),
      );
    },
  },
  {
    name: 'driver query fixture references cannot be forged with comments or SQL literals',
    run: () => {
      const pending = new Map([['future_rows', '20260817000000_future.sql']]);
      const label =
        "// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql\ndescribe('contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]', () => {});";
      return [
        "// pool.query('SELECT * FROM future_rows');",
        "/* pool.query('SELECT * FROM future_rows'); */",
        'const decoy = "pool.query(\'SELECT * FROM future_rows\')";',
        'pool.query("SELECT \'FROM future_rows\' AS message");',
        "pool.query('SELECT 1 /* FROM future_rows */');",
      ].every((decoy) =>
        pendingFixtureIssues(`${label}\n${decoy}`, pending).some((issue) =>
          issue.includes('no fixture reference'),
        ),
      );
    },
  },
  {
    name: 'pending fixture labels follow real immutable Jest aliases and conditional registration',
    run: () => {
      const pending = new Map([['future_rows', '20260817000000_future.sql']]);
      const fixture =
        '// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql\nconst prisma = { future_rows: {} };\n';
      const title =
        "'contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]'";
      return [
        `const suite = describe; suite(${title}, () => {});`,
        `const suite = process.env.PROOF ? describe : (_name: string, _body: () => void) => undefined; suite(${title}, () => {});`,
        `const suite = process.env.PROOF ? describe : describe.skip; suite(${title}, () => {});`,
        `import { describe as suite } from '@jest/globals'; suite(${title}, () => {});`,
        `const cases = test.each([1]); cases(${title}, () => {});`,
      ].every(
        (body) => pendingFixtureIssues(fixture + body, pending).length === 0,
      );
    },
  },
  {
    name: 'pending fixture labels reject non-Jest aliases, shadowed bindings and comment spoofs',
    run: () => {
      const pending = new Map([['future_rows', '20260817000000_future.sql']]);
      const fixture =
        '// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql\nconst prisma = { future_rows: {} };\n';
      const title =
        "'contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]'";
      return [
        `const suite = (_name: string, _body: () => void) => undefined; suite(${title}, () => {});`,
        `import { describe as suite } from './not-jest'; suite(${title}, () => {});`,
        `function body(describe: Function) { describe(${title}, () => {}); }`,
        `const describe = () => undefined; describe(${title}, () => {});`,
        `const suite = process.env.PROOF ? describe : arbitraryHelper; suite(${title}, () => {});`,
        `// const suite = describe;\nsuite(${title}, () => {});`,
      ].every((body) =>
        pendingFixtureIssues(fixture + body, pending).some((issue) =>
          issue.includes('missing Jest'),
        ),
      );
    },
  },
  {
    name: 'pending fixtures require actual refs, markers, and real Jest labels',
    run: () => {
      const pending = new Map([['future_rows', '20260817000000_future.sql']]);
      const actual = `const prisma = { future_rows: { findMany: fn() } };`;
      const unmarked = `${actual}\ndescribe('works', () => {});`;
      const commentSpoof = `${actual}\n// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql\n// describe('contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]', () => {});`;
      const marked = `// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql\n${actual}\nit('contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]', () => {});`;
      const markerOnly = `// PENDING-MIGRATION-COVERAGE: future_rows @ 20260817000000_future.sql\ndescribe('contract [PENDING MIGRATION — NOT DEPLOYED: future_rows]', () => {});`;
      return (
        pendingFixtureIssues(unmarked, pending).length === 2 &&
        pendingFixtureIssues(commentSpoof, pending).some((issue) =>
          issue.includes('Jest'),
        ) &&
        pendingFixtureIssues(marked, pending).length === 0 &&
        pendingFixtureIssues(markerOnly, pending).some((issue) =>
          issue.includes('no fixture reference'),
        ) &&
        pendingFixtureIssues(marked, new Map()).some((issue) =>
          issue.includes('stale marker'),
        )
      );
    },
  },
  {
    name: 'every PENDING_MIGRATION value must exist in supabase/migrations',
    run: () => {
      const names = pendingMigrationNamesIn(readFileSync(PENDING_HELPER, 'utf8'));
      const files = readdirSync(PENDING_DIR);
      return (
        names.length >= 12 &&
        names.includes('20261018020000_assessment_soft_delete.sql') &&
        missingPendingMigrations(names, files).length === 0 &&
        missingPendingMigrations([...names, '29990101000000_bogus.sql'], files)
          .join(',') === '29990101000000_bogus.sql' &&
        pendingMigrationNamesIn('export const OTHER = {} as const;').length === 0
      );
    },
  },
  {
    name: 'Deno, Jest, and Vitest tests are excluded from shipped call sites',
    run: () =>
      isScannedSourceName('index.ts') &&
      !isScannedSourceName('index_test.ts') &&
      !isScannedSourceName('service.spec.ts') &&
      !isScannedSourceName('widget.test.tsx'),
  },
];

/**
 * Every file name in the `PENDING_MIGRATION` map of the backend helper. This
 * is the repo-level home of the "named pending migration exists" guarantee:
 * the canonical backend run mounts only backend/, so a jest test cannot see
 * supabase/migrations (INV-VERIFY-013: every value, not one).
 */
export function pendingMigrationNamesIn(helperSource) {
  const block = helperSource.match(
    /export\s+const\s+PENDING_MIGRATION\s*=\s*{([\s\S]*?)}\s*as\s+const/,
  )?.[1];
  if (!block) return [];
  return [...block.matchAll(/^\s*[A-Z0-9_]+\s*:\s*(['"])([^'"]+)\1/gm)].map(
    (match) => match[2],
  );
}

/** Named pending migrations that are absent from the available file list. */
export function missingPendingMigrations(names, availableFiles) {
  const available = new Set(availableFiles);
  return names.filter((name) => !available.has(name));
}

function selftest() {
  let bad = 0;
  for (const test of SELFTEST) {
    let ok = false;
    try {
      ok = test.run() === true;
    } catch (error) {
      console.error(`SELFTEST THREW: ${test.name}: ${error.message}`);
    }
    if (!ok) {
      console.error(`SELFTEST FAILED: ${test.name}`);
      bad += 1;
    }
  }
  if (bad) process.exit(1);
  console.log(`PASS: ${SELFTEST.length} selftest cases`);
}

function addMissing(map, name, file, source, index) {
  if (!map.has(name)) map.set(name, []);
  const callSite = `${file}:${lineAt(source, index)}`;
  if (!map.get(name).includes(callSite)) map.get(name).push(callSite);
}

const CANONICAL_SCHEMA_GUARDS = new Set([
  'backend/src/common/pending-schema.helper',
  'supabase/functions/_shared/pending-schema',
  'backend/src/assessments/assessment-soft-delete.proxy',
]);

const CANONICAL_ASSESSMENT_GUARD =
  'backend/src/assessments/assessment-soft-delete.proxy';

/** R124: ranges protected by the real, imported fail-closed schema helper. */
export function appliedSchemaGuardRanges(source, file) {
  const uncommented = jsCommentsOnly(source);
  const importRegex =
    /\bimport\s*{([^}]*)}\s*from\s*(['"])([^'"]+)\2\s*;?/gs;
  const guardedBindings = new Set();
  for (const match of uncommented.matchAll(importRegex)) {
    if (!match[3].startsWith('.')) continue;
    const target = normalize(join(dirname(file), match[3])).replace(
      /\.ts$/,
      '',
    );
    for (const binding of match[1].split(',')) {
      const name = binding.trim();
      if (
        name === 'requireAppliedSchema' &&
        CANONICAL_SCHEMA_GUARDS.has(target) &&
        target !== CANONICAL_ASSESSMENT_GUARD
      ) {
        guardedBindings.add(name);
      }
      if (
        name === 'requireAssessmentSoftDeleteSchema' &&
        target === CANONICAL_ASSESSMENT_GUARD
      ) {
        guardedBindings.add(name);
      }
    }
  }
  if (guardedBindings.size === 0) return [];
  const code = jsCodeOnly(source);
  const ranges = [];
  for (const binding of guardedBindings) {
    const callPattern = new RegExp(`\\b${binding}\\s*\\(`, 'g');
    for (const match of code.matchAll(callPattern)) {
      const open = match.index + match[0].lastIndexOf('(');
      const close = matchingParen(code, open);
      if (close !== -1) ranges.push([open, close]);
    }
  }
  return ranges;
}

function indexInRanges(index, ranges) {
  return ranges.some(([from, to]) => index > from && index < to);
}

/**
 * Single classification path used by production and selftests. Keeping the
 * wiring pure makes a disconnected table/column scanner mutation observable
 * instead of letting helper-only tests pass (INV-VERIFY-013/014).
 */
export function classifyDependencies({
  sources,
  models,
  appliedFunctions,
  knownFunctions = appliedFunctions,
  appliedSchema,
}) {
  const assessmentProxyGuarded = assessmentPrismaProxyIsGuarded(sources);
  const missing = {
    rpcs: new Map(),
    tables: new Map(),
    columns: new Map(),
  };
  for (const { file, source } of sources) {
    const schemaGuardRanges = appliedSchemaGuardRanges(source, file);
    const functionRefs = [
      ...rpcRefsIn(source),
      ...rawSqlFunctionRefsIn(source, knownFunctions),
      ...dynamicRpcFunctionRefsIn(source, knownFunctions),
    ];
    const seenFunctions = new Set();
    for (const ref of functionRefs) {
      const identity = `${ref.name}\0${ref.index}`;
      if (seenFunctions.has(identity)) continue;
      seenFunctions.add(identity);
      if (indexInRanges(ref.index, schemaGuardRanges)) continue;
      if (!appliedFunctions.has(ref.name))
        addMissing(missing.rpcs, ref.name, file, source, ref.index);
    }
    const tableRefs = tableRefsIn(source, models);
    for (const ref of tableRefs) {
      if (indexInRanges(ref.index, schemaGuardRanges)) continue;
      if (!appliedSchema.tables.has(ref.name))
        addMissing(missing.tables, ref.name, file, source, ref.index);
    }
    const implicitAssessmentReads = new Set(
      tableRefs
        .filter(
          (ref) =>
            ref.model === 'assessments' &&
            returnsRowsByDefault(ref.method) &&
            !topLevelObjectKeys(callBodyAt(source, ref.open)).has('select') &&
            !topLevelObjectKeys(callBodyAt(source, ref.open)).has('omit'),
        )
        .map((ref) => ref.index),
    );
    for (const ref of columnRefsIn(source, models, tableRefs)) {
      if (indexInRanges(ref.index, schemaGuardRanges)) continue;
      if (
        assessmentProxyGuarded &&
        ref.name === 'assessments.deleted_at' &&
        implicitAssessmentReads.has(ref.index)
      ) {
        continue;
      }
      const table = ref.name.slice(0, ref.name.lastIndexOf('.'));
      if (
        appliedSchema.tables.has(table) &&
        !appliedSchema.columns.has(ref.name)
      )
        addMissing(missing.columns, ref.name, file, source, ref.index);
    }
  }
  return missing;
}

function dependencyNames(missing) {
  return Object.fromEntries(
    BASELINE_KEYS.map((key) => [key, [...missing[key].keys()].sort()]),
  );
}

export function compareBaseline(names, baseline) {
  return Object.fromEntries(
    BASELINE_KEYS.map((key) => [
      key,
      {
        added: names[key].filter((name) => !baseline[key].includes(name)),
        removed: baseline[key].filter((name) => !names[key].includes(name)),
      },
    ]),
  );
}

function readBaseline() {
  let baseline;
  try {
    baseline = JSON.parse(readFileSync(BASELINE_FILE, 'utf8'));
  } catch {
    console.error(
      `FAIL: ${BASELINE_FILE} is missing or unparseable — seed it with --update.`,
    );
    process.exit(1);
  }
  if (!validateBaseline(baseline)) {
    console.error(
      `FAIL: ${BASELINE_FILE} must be a sorted, unique { rpcs, tables, columns } object.`,
    );
    process.exit(1);
  }
  return baseline;
}

function main() {
  if (process.argv.includes('--selftest')) return selftest();

  let appliedSql = '';
  for (const file of APPLIED) {
    if (!existsSync(file)) {
      console.error(
        `FAIL: ${file} is missing — the applied schema IS this gate's subject.`,
      );
      process.exit(1);
    }
    // OWNER-2026-11-08-LOCAL: dev mode applies the WHOLE migration chain;
    // --prod-ledger (ship-time) keeps the vendored production-ledger slice.
    appliedSql +=
      file.endsWith('applied-ddl.sql') && ledgerHead() === LOCAL_CHAIN_HEAD
        ? buildAppliedDdl(LOCAL_CHAIN_HEAD).text
        : readFileSync(file, 'utf8');
  }
  if (appliedSql.length < MIN_APPLIED_BYTES) {
    console.error(
      `FAIL: the applied schema is only ${appliedSql.length} bytes (floor ${MIN_APPLIED_BYTES}) — it was truncated or the wrong files were read.`,
    );
    process.exit(1);
  }
  if (!existsSync(PRISMA_SCHEMA)) {
    console.error(`FAIL: ${PRISMA_SCHEMA} is missing.`);
    process.exit(1);
  }

  const appliedFunctions = definedFunctionsIn(appliedSql);
  const appliedSchema = definedSchemaIn(appliedSql);
  // Columns added by dynamic DDL (the updated_at DO block) are real applied columns.
  for (const column of backfilledColumnsFor(appliedSql, definedSchemaIn))
    appliedSchema.columns.add(column);
  if (
    appliedSchema.tables.size < MIN_APPLIED_TABLES ||
    appliedSchema.columns.size < MIN_APPLIED_COLUMNS
  ) {
    console.error(
      `FAIL: parsed only ${appliedSchema.tables.size} applied tables / ${appliedSchema.columns.size} columns ` +
        `(floors ${MIN_APPLIED_TABLES}/${MIN_APPLIED_COLUMNS}) — the DDL parser went vacuous.`,
    );
    process.exit(1);
  }
  const prismaModels = prismaModelsIn(readFileSync(PRISMA_SCHEMA, 'utf8'));
  if (prismaModels.size < MIN_APPLIED_TABLES) {
    console.error(
      `FAIL: parsed only ${prismaModels.size} Prisma models — ${PRISMA_SCHEMA} was truncated or the parser broke.`,
    );
    process.exit(1);
  }

  const pendingNames = pendingMigrationNamesIn(
    readFileSync(PENDING_HELPER, 'utf8'),
  );
  if (pendingNames.length < 12) {
    console.error(
      `FAIL: parsed only ${pendingNames.length} PENDING_MIGRATION values from ${PENDING_HELPER} — the parser went vacuous.`,
    );
    process.exit(1);
  }
  const absentPending = missingPendingMigrations(
    pendingNames,
    existsSync(PENDING_DIR) ? readdirSync(PENDING_DIR) : [],
  );
  if (absentPending.length) {
    console.error(
      `FAIL: PENDING_MIGRATION names migration files absent from ${PENDING_DIR}/ — the 503 would tell operators to apply a file that does not exist:`,
    );
    for (const name of absentPending) console.error(`  ${name}`);
    process.exit(1);
  }

  const pendingSources = {
    rpcs: new Map(),
    tables: new Map(),
    columns: new Map(),
  };
  let pendingSchema = {
    tables: new Set(appliedSchema.tables),
    columns: new Set(appliedSchema.columns),
  };
  if (existsSync(PENDING_DIR)) {
    for (const file of readdirSync(PENDING_DIR).sort()) {
      if (!file.endsWith('.sql')) continue;
      if (file.slice(0, 14) <= ledgerHead()) continue;
      const sql = readFileSync(join(PENDING_DIR, file), 'utf8');
      for (const name of definedFunctionsIn(sql)) {
        if (!appliedFunctions.has(name) && !pendingSources.rpcs.has(name))
          pendingSources.rpcs.set(name, file);
      }
      const schema = definedSchemaIn(sql, pendingSchema);
      for (const name of schema.tables) {
        if (!appliedSchema.tables.has(name) && !pendingSources.tables.has(name))
          pendingSources.tables.set(name, file);
      }
      for (const name of schema.columns) {
        if (
          !appliedSchema.columns.has(name) &&
          !pendingSources.columns.has(name)
        )
          pendingSources.columns.set(name, file);
      }
      pendingSchema = schema;
    }
  }

  const files = [];
  // Floor EACH source tree. A healthy backend must not conceal a missing edge
  // tree (or vice versa) and certify dependencies the gate never scanned.
  for (const [root, minFiles] of SCAN_ROOTS) {
    const rootFiles = walk(root, []);
    if (rootFiles.length < minFiles) {
      console.error(
        `FAIL: scanned only ${rootFiles.length} source files under ${root} ` +
          `(floor ${minFiles}) — that scan root is missing or the walk broke.`,
      );
      process.exit(1);
    }
    files.push(...rootFiles);
  }

  const sources = files.map((file) => ({
    file,
    source: readFileSync(file, 'utf8'),
  }));
  const knownFunctions = new Set([
    ...appliedFunctions,
    ...pendingSources.rpcs.keys(),
  ]);
  const missing = classifyDependencies({
    sources,
    models: prismaModels,
    appliedFunctions,
    knownFunctions,
    appliedSchema,
  });

  const fixtureFiles = walk('backend/src', [], true);
  if (fixtureFiles.length < MIN_BACKEND_SPECS) {
    console.error(
      `FAIL: scanned only ${fixtureFiles.length} backend specs (floor ${MIN_BACKEND_SPECS}) — fixture audit went vacuous.`,
    );
    process.exit(1);
  }
  // Fixture truth is about the deployment catalog, not whether production
  // reaches the table through a fail-closed wrapper. A guarded feature may be
  // safe to ship while its post-migration fixture still must say NOT DEPLOYED.
  const missingTableSources = new Map(pendingSources.tables);
  const fixtureIssues = [];
  // OWNER-2026-11-08-LOCAL: the deployment-catalog fixture labels are a
  // ship-time (--prod-ledger) concern; in the local whole-chain mode nothing is pending.
  for (const file of ledgerHead() === LOCAL_CHAIN_HEAD ? [] : fixtureFiles) {
    const source = readFileSync(file, 'utf8');
    for (const issue of pendingFixtureIssues(source, missingTableSources)) {
      fixtureIssues.push(`${file}: ${issue}`);
    }
  }

  const names = dependencyNames(missing);
  if (process.argv.includes('--update')) {
    const transition = updateShrinkOnlyRatchet({
      baselinePath: BASELINE_FILE,
      current: names,
      parseBaseline: (text) => {
        const value = JSON.parse(text);
        if (!validateBaseline(value)) throw new Error('expected sorted, unique dependency arrays');
        return value;
      },
      compare: (current, baseline) =>
        compareIdentityRecordDebt(current, baseline, BASELINE_KEYS),
      serialize: (current) => `${JSON.stringify(current, null, 2)}\n`,
      label: 'applied-schema dependency baseline',
    });
    console.log(
      `baseline ${transition.changed ? 'tightened' : 'unchanged'} -> ${names.rpcs.length} RPC / ${names.tables.length} table / ${names.columns.length} column dependencies`,
    );
    return;
  }

  const baseline = readBaseline();
  const changes = compareBaseline(names, baseline);
  console.log(
    `applied-schema deps: ${names.rpcs.length} RPC / ${names.tables.length} table / ${names.columns.length} column unapplied ` +
      `(baseline ${baseline.rpcs.length}/${baseline.tables.length}/${baseline.columns.length}) over ${files.length} files`,
  );
  for (const key of BASELINE_KEYS) {
    for (const name of names[key]) {
      const source = pendingSources[key].get(name);
      console.log(
        `  PENDING ${key.slice(0, -1).toUpperCase()} ${name} — ` +
          `${source ? `defined in ${PENDING_DIR}/${source}` : 'defined in NO migration at all'} — ` +
          `called from ${missing[key].get(name)[0]}`,
      );
    }
  }

  if (BASELINE_KEYS.some((key) => changes[key].added.length > 0)) {
    console.error(
      'FAIL: new code depends on applied-schema objects production does not have:',
    );
    for (const key of BASELINE_KEYS) {
      for (const name of changes[key].added) {
        const source = pendingSources[key].get(name);
        console.error(
          `  ${key.slice(0, -1).toUpperCase()} ${name} — ` +
            `${source ? `only in ${PENDING_DIR}/${source}` : 'defined in NO migration'} — ` +
            `${missing[key].get(name).join(', ')}`,
        );
      }
    }
    console.error(
      '  Either apply the migration, or gate the call path until it is applied.',
    );
    process.exit(1);
  }
  if (fixtureIssues.length) {
    console.error(
      'FAIL: specs simulate unapplied tables without truthful pending-migration coverage labels (INV-CONTRACT-008):',
    );
    for (const issue of fixtureIssues) console.error(`  ${issue}`);
    process.exit(1);
  }

  for (const key of BASELINE_KEYS) {
    const removed = changes[key].removed;
    if (removed.length) {
      console.log(
        `  RESOLVED ${key} since baseline: ${removed.join(', ')} — tighten with --update`,
      );
    }
  }
  console.log('PASS');
}

main();

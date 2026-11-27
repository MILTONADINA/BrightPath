#!/usr/bin/env node
/**
 * INV-CONTRACT-003 / INV-VERIFY-010 — the OTHER vendored half.
 *
 * The canonical Docker verification mounts `backend/` only, so
 * `supabase/migrations/` does not exist inside it. Two files vendor that
 * evidence into the mount:
 *
 *   backend/prisma/applied-ddl.sql              post-baseline migrations
 *   backend/prisma/migrations/0_baseline/…sql   the January-2026 baseline
 *
 * Gate [31] regenerated and diffed the first one. The second had no gate at
 * all — `scripts/vendor-applied-ddl.mjs` deliberately EXCLUDES baselines from
 * what it regenerates — so a stale baseline inside the mount could not be
 * contradicted by its canonical source, which is invisible there. Everything
 * that reads it (`scripts/check-applied-schema-deps.mjs`, the live-cascade and
 * subject-delete drift specs) would keep certifying against a contract the
 * database no longer has.
 *
 * The two files are NOT byte-identical by design: the vendored copy is a
 * Prisma-introspected dump, so it additionally carries the `auth` schema and
 * spells four generated columns with their `GENERATED ALWAYS AS …` clause. So
 * this compares the thing the consumers actually read — the PUBLIC-schema
 * object contract: every table with its column names and base types, every
 * foreign key with its ON DELETE action, and every enum with its values.
 *
 * Usage:
 *   node scripts/check-vendored-baseline-freshness.mjs
 *   node scripts/check-vendored-baseline-freshness.mjs --selftest
 */
import { readFileSync } from 'node:fs';

const DEFAULT_CANONICAL = 'supabase/migrations/20260117000000_baseline.sql';
const DEFAULT_VENDORED = 'backend/prisma/migrations/0_baseline/migration.sql';

/**
 * Both halves are overridable so the gate's own failure branch can be exercised
 * against copies. A check whose deny path has never run is not a check
 * (INV-VERIFY-001).
 */
function resolvePaths(argv) {
  const read = (flag, fallback) => {
    const inline = argv.find((argument) => argument.startsWith(`${flag}=`));
    if (inline) return inline.slice(flag.length + 1);
    const index = argv.indexOf(flag);
    return index !== -1 && argv[index + 1] ? argv[index + 1] : fallback;
  };
  return {
    canonical: read('--canonical', DEFAULT_CANONICAL),
    vendored: read('--vendored', DEFAULT_VENDORED),
  };
}

/**
 * A parse that finds nothing is not a pass (INV-VERIFY-002). These floors sit
 * just under the measured values, so a parser regression reports FAIL instead
 * of certifying two empty corpora as identical.
 */
const MIN_PUBLIC_TABLES = 380;
const MIN_PUBLIC_COLUMNS = 4500;
const MIN_PUBLIC_FOREIGN_KEYS = 900;

/** Split SQL into statements, respecting quotes, dollar bodies and comments. */
export function splitStatements(sql) {
  const statements = [];
  let current = '';
  let index = 0;
  while (index < sql.length) {
    const char = sql[index];
    const rest = sql.slice(index);
    if (rest.startsWith('--')) {
      const end = sql.indexOf('\n', index);
      index = end === -1 ? sql.length : end + 1;
      current += ' ';
      continue;
    }
    if (rest.startsWith('/*')) {
      const end = sql.indexOf('*/', index + 2);
      index = end === -1 ? sql.length : end + 2;
      current += ' ';
      continue;
    }
    if (char === '$') {
      const tag = rest.match(/^\$[A-Za-z_]*\$/);
      if (tag) {
        const end = sql.indexOf(tag[0], index + tag[0].length);
        const stop = end === -1 ? sql.length : end + tag[0].length;
        current += sql.slice(index, stop);
        index = stop;
        continue;
      }
    }
    if (char === "'" || char === '"') {
      let cursor = index + 1;
      while (cursor < sql.length) {
        if (sql[cursor] === char && sql[cursor + 1] === char) {
          cursor += 2;
          continue;
        }
        if (sql[cursor] === char) break;
        cursor += 1;
      }
      current += sql.slice(index, cursor + 1);
      index = cursor + 1;
      continue;
    }
    if (char === ';') {
      statements.push(current.trim());
      current = '';
      index += 1;
      continue;
    }
    current += char;
    index += 1;
  }
  if (current.trim()) statements.push(current.trim());
  return statements.filter(Boolean);
}

function unquote(name) {
  return name.replace(/^"(.*)"$/s, '$1').replace(/""/g, '"');
}

/** `"auth"."users"` / `public.thing` / `thing` -> { schema, name }. */
function qualifiedName(raw) {
  const parts = raw.trim().match(/("(?:[^"]|"")*"|[A-Za-z_][\w$]*)(?:\s*\.\s*("(?:[^"]|"")*"|[A-Za-z_][\w$]*))?/);
  if (!parts) return null;
  return parts[2]
    ? { schema: unquote(parts[1]), name: unquote(parts[2]) }
    : { schema: 'public', name: unquote(parts[1]) };
}

/** Top-level comma-separated items of a parenthesised body. */
function topLevelItems(body) {
  const items = [];
  let depth = 0;
  let current = '';
  for (let index = 0; index < body.length; index += 1) {
    const char = body[index];
    if (char === '"' || char === "'") {
      let cursor = index + 1;
      while (cursor < body.length && body[cursor] !== char) cursor += 1;
      current += body.slice(index, cursor + 1);
      index = cursor;
      continue;
    }
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      items.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) items.push(current.trim());
  return items;
}

const TABLE_CONSTRAINT = /^(CONSTRAINT|PRIMARY\s+KEY|UNIQUE|FOREIGN\s+KEY|CHECK|EXCLUDE|LIKE)\b/i;

function parenthesised(statement) {
  const open = statement.indexOf('(');
  if (open === -1) return null;
  let depth = 0;
  for (let index = open; index < statement.length; index += 1) {
    if (statement[index] === '(') depth += 1;
    if (statement[index] === ')') {
      depth -= 1;
      if (depth === 0) return statement.slice(open + 1, index);
    }
  }
  return null;
}

/**
 * The PUBLIC-schema object contract of one DDL document.
 * Returns sorted signature strings plus the counts used for the floors.
 */
export function publicSchemaContract(sql) {
  const tables = new Map();
  const foreignKeys = new Set();
  const enums = new Set();
  let columnCount = 0;

  for (const statement of splitStatements(sql)) {
    const normalized = statement.replace(/\s+/g, ' ').trim();

    const createTable = normalized.match(
      /^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*))?)\s*\(/i,
    );
    if (createTable) {
      const target = qualifiedName(createTable[1]);
      if (!target || target.schema !== 'public') continue;
      const body = parenthesised(normalized);
      if (body === null) continue;
      const columns = [];
      for (const item of topLevelItems(body)) {
        if (TABLE_CONSTRAINT.test(item)) {
          const inlineFk = item.match(
            /FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+((?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*))?)\s*\(([^)]*)\)(.*)$/i,
          );
          if (inlineFk) {
            foreignKeys.add(foreignKeySignature(target.name, inlineFk));
          }
          continue;
        }
        const column = item.match(/^("(?:[^"]|"")*"|[A-Za-z_][\w$]*)\s+(.+)$/s);
        if (!column) continue;
        columns.push(`${unquote(column[1])} ${baseType(column[2])}`);
      }
      columnCount += columns.length;
      tables.set(target.name, columns.sort());
      continue;
    }

    const addConstraint = normalized.match(
      /^ALTER\s+TABLE\s+(?:ONLY\s+)?((?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*))?)\s+ADD\s+CONSTRAINT\s+(?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*)\s+FOREIGN\s+KEY\s*\(([^)]*)\)\s*REFERENCES\s+((?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*))?)\s*\(([^)]*)\)(.*)$/i,
    );
    if (addConstraint) {
      const target = qualifiedName(addConstraint[1]);
      if (!target || target.schema !== 'public') continue;
      foreignKeys.add(
        foreignKeySignature(target.name, [
          null,
          addConstraint[2],
          addConstraint[3],
          addConstraint[4],
          addConstraint[5],
        ]),
      );
      continue;
    }

    const createEnum = normalized.match(
      /^CREATE\s+TYPE\s+((?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*)(?:\s*\.\s*(?:"(?:[^"]|"")*"|[A-Za-z_][\w$]*))?)\s+AS\s+ENUM\s*\(([^)]*)\)/i,
    );
    if (createEnum) {
      const target = qualifiedName(createEnum[1]);
      if (!target || target.schema !== 'public') continue;
      const values = createEnum[2]
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
        .sort();
      enums.add(`${target.name}(${values.join(',')})`);
    }
  }

  const signatures = [
    ...[...tables].map(([name, columns]) => `TABLE ${name}(${columns.join(', ')})`),
    ...[...foreignKeys].map((fk) => `FK ${fk}`),
    ...[...enums].map((value) => `ENUM ${value}`),
  ].sort();

  return {
    signatures,
    counts: {
      tables: tables.size,
      columns: columnCount,
      foreignKeys: foreignKeys.size,
      enums: enums.size,
    },
  };
}

function baseType(rest) {
  // The declared type only, up to the first modifier. `DECIMAL(15,2)` is the
  // contract; `GENERATED ALWAYS AS (…) STORED` is how the live database
  // computes it, and the Prisma introspection carries that where the Supabase
  // dump does not.
  const match = rest.match(/^([A-Za-z_][\w ]*?(?:\s*\([^)]*\))?(?:\s*\[\s*\])*)\s*(?:$|NOT\s+NULL|NULL|DEFAULT|GENERATED|COLLATE|CONSTRAINT|CHECK|REFERENCES|PRIMARY|UNIQUE)/i);
  const raw = (match ? match[1] : rest).trim();
  return raw.replace(/\s+/g, ' ').toUpperCase();
}

function foreignKeySignature(table, match) {
  const columns = match[1]
    .split(',')
    .map((value) => unquote(value.trim()))
    .join(',');
  const target = qualifiedName(match[2]);
  const targetColumns = match[3]
    .split(',')
    .map((value) => unquote(value.trim()))
    .join(',');
  const onDelete = (match[4] ?? '').match(/ON\s+DELETE\s+(CASCADE|SET\s+NULL|SET\s+DEFAULT|RESTRICT|NO\s+ACTION)/i);
  const action = onDelete ? onDelete[1].replace(/\s+/g, ' ').toUpperCase() : 'NO ACTION';
  return `${table}(${columns}) -> ${target ? `${target.schema}.${target.name}` : '?'}(${targetColumns}) ON DELETE ${action}`;
}

function compare(canonical, vendored) {
  const canonicalSet = new Set(canonical.signatures);
  const vendoredSet = new Set(vendored.signatures);
  return {
    missing: canonical.signatures.filter((signature) => !vendoredSet.has(signature)),
    extra: vendored.signatures.filter((signature) => !canonicalSet.has(signature)),
  };
}

const SELFTEST_CASES = [
  {
    name: 'an identical public contract compares clean',
    run: () => {
      const sql = 'CREATE TABLE "public"."a" ("id" UUID NOT NULL, "amount" DECIMAL(15,2));';
      const diff = compare(publicSchemaContract(sql), publicSchemaContract(sql));
      return diff.missing.length === 0 && diff.extra.length === 0;
    },
  },
  {
    name: 'a dropped column in the vendored copy is detected',
    run: () => {
      const canonical = 'CREATE TABLE "public"."a" ("id" UUID, "tenant_id" UUID);';
      const vendored = 'CREATE TABLE "public"."a" ("id" UUID);';
      return compare(publicSchemaContract(canonical), publicSchemaContract(vendored)).missing.length === 1;
    },
  },
  {
    name: 'an added table in the canonical baseline is detected',
    run: () => {
      const canonical = 'CREATE TABLE "public"."a" ("id" UUID); CREATE TABLE "public"."b" ("id" UUID);';
      const vendored = 'CREATE TABLE "public"."a" ("id" UUID);';
      return compare(publicSchemaContract(canonical), publicSchemaContract(vendored)).missing[0].startsWith('TABLE b');
    },
  },
  {
    name: 'a changed column type is detected',
    run: () => {
      const canonical = 'CREATE TABLE "public"."a" ("amount" DECIMAL(15,2));';
      const vendored = 'CREATE TABLE "public"."a" ("amount" DOUBLE PRECISION);';
      const diff = compare(publicSchemaContract(canonical), publicSchemaContract(vendored));
      return diff.missing.length === 1 && diff.extra.length === 1;
    },
  },
  {
    name: 'a GENERATED clause is not a contract difference',
    run: () => {
      const canonical = 'CREATE TABLE "public"."a" ("balance" DECIMAL(15,2) );';
      const vendored =
        'CREATE TABLE "public"."a" ("balance" DECIMAL(15,2) GENERATED ALWAYS AS (total_amount - amount_paid) STORED);';
      const diff = compare(publicSchemaContract(canonical), publicSchemaContract(vendored));
      return diff.missing.length === 0 && diff.extra.length === 0;
    },
  },
  {
    name: 'a non-public schema is ignored on both sides',
    run: () => {
      const canonical = 'CREATE TABLE "public"."a" ("id" UUID);';
      const vendored = 'CREATE TABLE "auth"."users" ("id" UUID); CREATE TABLE "public"."a" ("id" UUID);';
      const diff = compare(publicSchemaContract(canonical), publicSchemaContract(vendored));
      return diff.missing.length === 0 && diff.extra.length === 0;
    },
  },
  {
    name: 'a weakened ON DELETE action is detected',
    run: () => {
      const canonical =
        'ALTER TABLE "public"."a" ADD CONSTRAINT "a_b_fkey" FOREIGN KEY ("b_id") REFERENCES "public"."b"("id") ON DELETE CASCADE ON UPDATE NO ACTION;';
      const vendored =
        'ALTER TABLE "public"."a" ADD CONSTRAINT "a_b_fkey" FOREIGN KEY ("b_id") REFERENCES "public"."b"("id") ON DELETE SET NULL ON UPDATE NO ACTION;';
      const diff = compare(publicSchemaContract(canonical), publicSchemaContract(vendored));
      return diff.missing.length === 1 && diff.missing[0].includes('ON DELETE CASCADE');
    },
  },
  {
    name: 'an unqualified table name is treated as public',
    run: () => publicSchemaContract('CREATE TABLE a ("id" UUID);').counts.tables === 1,
  },
  {
    name: 'a semicolon inside a string literal does not split a statement',
    run: () =>
      splitStatements(`CREATE TABLE "public"."a" ("x" TEXT DEFAULT 'a;b');`).length === 1,
  },
  {
    name: 'an enum value change is detected',
    run: () => {
      const canonical = `CREATE TYPE "public"."s" AS ENUM ('a', 'b');`;
      const vendored = `CREATE TYPE "public"."s" AS ENUM ('a');`;
      return compare(publicSchemaContract(canonical), publicSchemaContract(vendored)).missing.length === 1;
    },
  },
];

export function selftest() {
  return SELFTEST_CASES.flatMap((testCase) => {
    try {
      return testCase.run() ? [] : [`${testCase.name}: expected true`];
    } catch (error) {
      return [`${testCase.name} threw: ${error.message}`];
    }
  });
}

function report(label, entries) {
  entries.slice(0, 15).forEach((entry) => console.error(`        ${label} ${entry}`));
  if (entries.length > 15) console.error(`        … and ${entries.length - 15} more`);
}

function main() {
  const failures = selftest();
  if (failures.length > 0) {
    console.error('FAIL: vendored-baseline selftest failed —');
    failures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log(
      `PASS: vendored-baseline selftest — ${SELFTEST_CASES.length} shapes classified correctly`,
    );
    return;
  }

  const { canonical: CANONICAL, vendored: VENDORED } = resolvePaths(process.argv.slice(2));
  let canonicalSql;
  let vendoredSql;
  try {
    canonicalSql = readFileSync(CANONICAL, 'utf8');
    vendoredSql = readFileSync(VENDORED, 'utf8');
  } catch (error) {
    console.error(`FAIL: cannot read a baseline half: ${error.message}`);
    process.exit(1);
  }

  const canonical = publicSchemaContract(canonicalSql);
  const vendored = publicSchemaContract(vendoredSql);

  const floors = [
    ['public tables', canonical.counts.tables, MIN_PUBLIC_TABLES, CANONICAL],
    ['public columns', canonical.counts.columns, MIN_PUBLIC_COLUMNS, CANONICAL],
    ['public foreign keys', canonical.counts.foreignKeys, MIN_PUBLIC_FOREIGN_KEYS, CANONICAL],
    ['public tables', vendored.counts.tables, MIN_PUBLIC_TABLES, VENDORED],
    ['public columns', vendored.counts.columns, MIN_PUBLIC_COLUMNS, VENDORED],
    ['public foreign keys', vendored.counts.foreignKeys, MIN_PUBLIC_FOREIGN_KEYS, VENDORED],
  ].filter(([, current, floor]) => current < floor);
  if (floors.length > 0) {
    for (const [label, current, floor, file] of floors) {
      console.error(
        `FAIL: parsed only ${current} ${label} from ${file} (floor ${floor}) — the ` +
          'parse is vacuous, so two matching contracts prove nothing.',
      );
    }
    process.exit(1);
  }

  const { missing, extra } = compare(canonical, vendored);
  if (missing.length > 0 || extra.length > 0) {
    console.error(
      `FAIL: ${VENDORED} no longer carries the public-schema contract of ${CANONICAL}.\n` +
        '      The backend-only Docker mount reads the vendored copy and cannot see\n' +
        '      the canonical one, so this drift is invisible to every check inside it.\n' +
        `      Re-vendor the baseline (introspect the live database into ${VENDORED}).`,
    );
    if (missing.length > 0) report('only in the canonical baseline:', missing);
    if (extra.length > 0) report('only in the vendored copy:', extra);
    process.exit(1);
  }

  console.log(
    `PASS: vendored baseline carries the canonical public contract ` +
      `(${canonical.counts.tables} tables, ${canonical.counts.columns} columns, ` +
      `${canonical.counts.foreignKeys} foreign keys, ${canonical.counts.enums} enums).`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();

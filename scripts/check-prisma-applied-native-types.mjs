#!/usr/bin/env node
/** INV-TIME-002: Prisma native date/money types must match applied DDL. */
import { readFileSync } from 'node:fs';

const SCHEMA_PATH = 'backend/prisma/schema.prisma';
const BASELINE_PATH = 'backend/prisma/migrations/0_baseline/migration.sql';
const APPLIED_PATH = 'backend/prisma/applied-ddl.sql';
const MIN_NATIVE_FIELDS = 1_000;
const MIN_APPLIED_TABLES = 450;

function identifierParts(value) {
  return [...value.matchAll(/"((?:""|[^"])*)"|([A-Za-z_][A-Za-z0-9_$]*)/g)]
    .map((match) => (match[1] ?? match[2]).replaceAll('""', '"'));
}

function tableKey(value, defaultSchema = 'public') {
  const parts = identifierParts(value).map((part) => part.toLowerCase());
  if (parts.length === 0) return null;
  const table = parts.at(-1);
  const schema = parts.length > 1 ? parts.at(-2) : defaultSchema;
  return `${schema}.${table}`;
}

function matchingParen(source, open) {
  let depth = 0;
  for (let index = open; index < source.length; index += 1) {
    if (source[index] === '(') depth += 1;
    else if (source[index] === ')' && --depth === 0) return index;
  }
  return -1;
}

function splitTopLevel(value) {
  const out = [];
  let start = 0;
  let depth = 0;
  let quoted = false;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === '"') {
      if (quoted && value[index + 1] === '"') index += 1;
      else quoted = !quoted;
    } else if (!quoted && char === '(') depth += 1;
    else if (!quoted && char === ')') depth -= 1;
    else if (!quoted && char === ',' && depth === 0) {
      out.push(value.slice(start, index));
      start = index + 1;
    }
  }
  out.push(value.slice(start));
  return out;
}

function sqlCodeOnly(sql) {
  let out = '';
  let index = 0;
  let state = 'code';
  let dollar = '';
  while (index < sql.length) {
    const char = sql[index];
    const next = sql[index + 1];
    if (state === 'code' && char === '-' && next === '-') {
      state = 'line'; out += '  '; index += 2; continue;
    }
    if (state === 'code' && char === '/' && next === '*') {
      state = 'block'; out += '  '; index += 2; continue;
    }
    if (state === 'code' && char === "'") {
      state = 'string'; out += ' '; index += 1; continue;
    }
    if (state === 'code' && char === '$') {
      const match = sql.slice(index).match(/^\$[A-Za-z_0-9]*\$/);
      if (match) {
        dollar = match[0]; state = 'dollar'; out += ' '.repeat(dollar.length);
        index += dollar.length; continue;
      }
    }
    if (state === 'line') {
      if (char === '\n') { state = 'code'; out += '\n'; } else out += ' ';
      index += 1; continue;
    }
    if (state === 'block') {
      if (char === '*' && next === '/') {
        state = 'code'; out += '  '; index += 2;
      } else { out += char === '\n' ? '\n' : ' '; index += 1; }
      continue;
    }
    if (state === 'string') {
      if (char === "'" && next === "'") { out += '  '; index += 2; }
      else if (char === "'") { state = 'code'; out += ' '; index += 1; }
      else { out += char === '\n' ? '\n' : ' '; index += 1; }
      continue;
    }
    if (state === 'dollar') {
      if (sql.startsWith(dollar, index)) {
        state = 'code'; out += ' '.repeat(dollar.length); index += dollar.length;
      } else { out += char === '\n' ? '\n' : ' '; index += 1; }
      continue;
    }
    out += char;
    index += 1;
  }
  return out;
}

function executableCode(sql) {
  const code = [...sqlCodeOnly(sql)];
  const doBlock = /\bDO\s+(\$[A-Za-z_0-9]*\$)([\s\S]*?)\1/gi;
  for (const match of sql.matchAll(doBlock)) {
    const offset = match[0].indexOf(match[2]);
    const body = sqlCodeOnly(match[2]);
    for (let index = 0; index < body.length; index += 1) {
      code[match.index + offset + index] = body[index];
    }
  }
  return code.join('');
}

function normalizedNativeType(text) {
  const decimal = text.match(/^(?:DECIMAL|NUMERIC)(?:\s*\(\s*(\d+)\s*,\s*(\d+)\s*\))?/i);
  if (decimal) {
    return decimal[1] ? `decimal(${Number(decimal[1])},${Number(decimal[2])})` : 'decimal(unbounded)';
  }
  if (/^DATE\b/i.test(text)) return 'date';
  const timestamptz = text.match(/^(?:TIMESTAMPTZ|TIMESTAMP\s*(?:\(\s*(\d+)\s*\))?\s+WITH\s+TIME\s+ZONE)(?:\s*\(\s*(\d+)\s*\))?/i);
  if (timestamptz) return `timestamptz(${Number(timestamptz[1] ?? timestamptz[2] ?? 6)})`;
  const timestamp = text.match(/^TIMESTAMP(?:\s*\(\s*(\d+)\s*\))?(?:\s+WITHOUT\s+TIME\s+ZONE)?/i);
  if (timestamp) return `timestamp(${Number(timestamp[1] ?? 6)})`;
  const time = text.match(/^TIME(?:\s*\(\s*(\d+)\s*\))?(?:\s+WITHOUT\s+TIME\s+ZONE)?/i);
  if (time) return `time(${Number(time[1] ?? 6)})`;
  return null;
}

function columnDefinition(part) {
  const match = part.match(/^\s*("(?:""|[^"])+"|[A-Za-z_][A-Za-z0-9_$]*)\s+([\s\S]+)$/);
  if (!match) return null;
  const column = identifierParts(match[1])[0]?.toLowerCase();
  if (!column || ['constraint', 'primary', 'unique', 'foreign', 'check', 'exclude'].includes(column)) return null;
  const type = normalizedNativeType(match[2].trim());
  return { column, type };
}

/** Ordered CREATE/ALTER state for native types in applied PostgreSQL DDL. */
export function ddlNativeTypesIn(
  sql,
  initial = { types: new Map(), columns: new Set(), tables: new Set() },
) {
  const code = executableCode(sql);
  const seed = initial instanceof Map
    ? {
        types: initial,
        columns: new Set(initial.keys()),
        tables: new Set(
          [...initial.keys()].map((key) => key.split('.').slice(0, -1).join('.')),
        ),
      }
    : initial;
  const types = new Map(seed.types);
  const columns = new Set(seed.columns);
  const tables = new Set(seed.tables);
  const events = [];
  const qualified = '(?:"(?:""|[^"])+"|[A-Za-z_][A-Za-z0-9_$]*)(?:\\s*\\.\\s*(?:"(?:""|[^"])+"|[A-Za-z_][A-Za-z0-9_$]*))?';
  const create = new RegExp(`\\bCREATE\\s+(?:UNLOGGED\\s+)?TABLE\\s+(?:IF\\s+NOT\\s+EXISTS\\s+)?(${qualified})`, 'gi');
  for (const match of code.matchAll(create)) {
    const after = match.index + match[0].length;
    const whitespace = code.slice(after).search(/\S/);
    const open = whitespace < 0 ? -1 : after + whitespace;
    if (open < 0 || code[open] !== '(') continue;
    const close = matchingParen(code, open);
    if (close > open) {
      events.push({
        index: match.index,
        kind: 'create',
        table: tableKey(match[1]),
        body: code.slice(open + 1, close),
        ifNotExists: /\bIF\s+NOT\s+EXISTS\b/i.test(match[0]),
      });
    }
  }
  const dropTable = new RegExp(`\\bDROP\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?(${qualified})(?:\\s+CASCADE|\\s+RESTRICT)?\\s*;`, 'gi');
  for (const match of code.matchAll(dropTable)) {
    events.push({ index: match.index, kind: 'drop-table', table: tableKey(match[1]), body: '' });
  }
  const alter = new RegExp(`\\bALTER\\s+TABLE\\s+(?:IF\\s+EXISTS\\s+)?(?:ONLY\\s+)?(${qualified})\\s+([\\s\\S]*?);`, 'gi');
  for (const match of code.matchAll(alter)) {
    events.push({ index: match.index, kind: 'alter', table: tableKey(match[1]), body: match[2] });
  }
  for (const event of events.sort((left, right) => left.index - right.index)) {
    if (!event.table) continue;
    if (event.kind === 'drop-table') {
      tables.delete(event.table);
      for (const key of [...columns]) {
        if (key.startsWith(`${event.table}.`)) columns.delete(key);
      }
      for (const key of [...types.keys()]) {
        if (key.startsWith(`${event.table}.`)) types.delete(key);
      }
      continue;
    }
    if (event.kind === 'create') {
      // PostgreSQL leaves an existing table untouched for CREATE TABLE IF NOT
      // EXISTS. Treating that statement as a replacement erased the baseline
      // column types and manufactured drift from a migration that is a no-op.
      if (event.ifNotExists && tables.has(event.table)) continue;
      for (const key of [...columns]) {
        if (key.startsWith(`${event.table}.`)) columns.delete(key);
      }
      for (const key of [...types.keys()]) {
        if (key.startsWith(`${event.table}.`)) types.delete(key);
      }
      tables.add(event.table);
      for (const part of splitTopLevel(event.body)) {
        const definition = columnDefinition(part);
        if (definition) {
          const key = `${event.table}.${definition.column}`;
          columns.add(key);
          if (definition.type) types.set(key, definition.type);
          else types.delete(key);
        }
      }
      continue;
    }
    if (!tables.has(event.table)) continue;
    for (const action of splitTopLevel(event.body)) {
      const added = action.match(/^\s*ADD\s+(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?([\s\S]+)$/i);
      if (added) {
        const definition = columnDefinition(added[1]);
        if (definition) {
          const key = `${event.table}.${definition.column}`;
          columns.add(key);
          if (definition.type) types.set(key, definition.type);
          else types.delete(key);
        }
      }
      const changed = action.match(/^\s*ALTER\s+(?:COLUMN\s+)?("(?:""|[^"])+"|[A-Za-z_][A-Za-z0-9_$]*)\s+(?:SET\s+DATA\s+)?TYPE\s+([\s\S]+)$/i);
      if (changed) {
        const column = identifierParts(changed[1])[0]?.toLowerCase();
        const type = normalizedNativeType(changed[2].trim());
        if (column) {
          const key = `${event.table}.${column}`;
          if (type) types.set(key, type);
          else types.delete(key);
        }
      }
      const dropped = action.match(/^\s*DROP\s+(?:COLUMN\s+)?(?:IF\s+EXISTS\s+)?("(?:""|[^"])+"|[A-Za-z_][A-Za-z0-9_$]*)/i);
      if (dropped) {
        const column = identifierParts(dropped[1])[0]?.toLowerCase();
        if (column) {
          const key = `${event.table}.${column}`;
          columns.delete(key);
          types.delete(key);
        }
      }
    }
  }
  return { types, columns, tables };
}

export function prismaNativeTypesIn(schema) {
  const fields = [];
  const model = /^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm;
  for (const match of schema.matchAll(model)) {
    const mapped = match[2].match(/@@map\("([^"]+)"\)/)?.[1];
    const schema = match[2].match(/@@schema\("([^"]+)"\)/)?.[1] ?? 'public';
    const table = `${schema.toLowerCase()}.${(mapped ?? match[1]).toLowerCase()}`;
    const blockOffset = match.index + match[0].indexOf(match[2]);
    for (const field of match[2].matchAll(/^\s*(\w+)\s+\w+[?\[\]]*[^\n]*@db\.(Decimal|Date|Timestamptz|Timestamp|Time)(?:\(\s*(\d+)(?:\s*,\s*(\d+))?\s*\))?/gm)) {
      const kind = field[2];
      let type;
      if (kind === 'Decimal') {
        type = field[3]
          ? `decimal(${Number(field[3])},${Number(field[4])})`
          : 'decimal(unbounded)';
      }
      else if (kind === 'Date') type = 'date';
      else type = `${kind.toLowerCase()}(${Number(field[3] ?? 6)})`;
      fields.push({
        key: `${table}.${field[1].toLowerCase()}`,
        type,
        line: schema.slice(0, blockOffset + field.index).split('\n').length,
      });
    }
  }
  return fields;
}

export function nativeTypeDrift(fields, appliedState) {
  // Existence is separately fail-closed under INV-CONTRACT-008 / gate [43].
  // This gate owns the type comparison once a column is in the applied corpus.
  return fields.filter(
    (field) =>
      appliedState.columns.has(field.key) &&
      appliedState.types.get(field.key) !== field.type,
  );
}

export function selftest() {
  const baseline = 'CREATE TABLE "public"."money" ("amount" DECIMAL(10,2), "day" DATE, "at" TIMESTAMPTZ(6));';
  const applied = 'ALTER TABLE public.money ALTER COLUMN amount TYPE numeric(15, 2);';
  const ddl = ddlNativeTypesIn(applied, ddlNativeTypesIn(baseline)).types;
  const schema = `model Money {\n amount Decimal @db.Decimal(15, 2)\n day DateTime @db.Date\n at DateTime @db.Timestamptz(6)\n @@map("money")\n}`;
  const prisma = prismaNativeTypesIn(schema);
  const failures = [];
  if (ddl.get('public.money.amount') !== 'decimal(15,2)') failures.push('ALTER TYPE was ignored');
  if (prisma.length !== 3) failures.push(`expected 3 Prisma native fields, got ${prisma.length}`);
  if (prisma.some((field) => ddl.get(field.key) !== field.type)) failures.push('matching schema/DDL types disagreed');
  const mismatched = nativeTypeDrift(
    [{ key: 'public.money.amount', type: 'decimal(12,2)' }],
    ddlNativeTypesIn(baseline),
  );
  if (mismatched.length !== 1) failures.push('a Prisma/applied precision mismatch passed');
  const bare = prismaNativeTypesIn('model X {\n value Decimal @db.Decimal\n}');
  if (bare[0]?.type !== 'decimal(unbounded)') failures.push('bare Prisma Decimal was not treated as unconstrained numeric');
  const unboundedDdl = ddlNativeTypesIn('CREATE TABLE x (value numeric);');
  if (nativeTypeDrift(bare, unboundedDdl).length !== 0) {
    failures.push('matching unconstrained Prisma Decimal / SQL numeric was reported as drift');
  }
  const nonNative = ddlNativeTypesIn(
    'ALTER TABLE public.money ALTER COLUMN amount TYPE integer;',
    ddlNativeTypesIn(baseline),
  );
  if (nonNative.types.has('public.money.amount')) {
    failures.push('ALTER TYPE to a non-native type retained stale native state');
  }
  if (nativeTypeDrift(prisma, nonNative).length !== 1) {
    failures.push('Prisma native type versus applied non-native type passed');
  }
  const noOpCreate = ddlNativeTypesIn(
    'CREATE TABLE IF NOT EXISTS public.money (amount integer);',
    ddlNativeTypesIn(baseline),
  );
  if (noOpCreate.types.get('public.money.amount') !== 'decimal(10,2)') {
    failures.push('CREATE TABLE IF NOT EXISTS replaced an existing table');
  }
  const firstCreate = ddlNativeTypesIn(
    'CREATE TABLE IF NOT EXISTS public.first_seen (amount numeric(9,2));',
  );
  if (firstCreate.types.get('public.first_seen.amount') !== 'decimal(9,2)') {
    failures.push('CREATE TABLE IF NOT EXISTS failed to create a missing table');
  }
  const droppedColumn = ddlNativeTypesIn(
    'ALTER TABLE public.money DROP COLUMN amount;',
    ddlNativeTypesIn(baseline),
  );
  if (droppedColumn.columns.has('public.money.amount') || droppedColumn.types.has('public.money.amount')) {
    failures.push('DROP COLUMN retained stale column/native state');
  }
  const recreated = ddlNativeTypesIn(
    'DROP TABLE public.money; CREATE TABLE public.money (amount text);',
    ddlNativeTypesIn(baseline),
  );
  if (recreated.types.has('public.money.amount')) {
    failures.push('DROP/recreate with a non-native column retained stale state');
  }
  const collisionSchema = [
    'model AuthUser {',
    ' createdAt DateTime @db.Timestamptz(6)',
    ' @@map("users")',
    ' @@schema("auth")',
    '}',
    'model PublicUser {',
    ' createdAt DateTime @db.Timestamptz(6)',
    ' @@map("users")',
    ' @@schema("public")',
    '}',
  ].join('\n');
  const collisionDdl = ddlNativeTypesIn(
    'CREATE TABLE auth.users (createdAt timestamptz(6)); CREATE TABLE public.users (createdAt date);',
  );
  const collisionDrift = nativeTypeDrift(
    prismaNativeTypesIn(collisionSchema),
    collisionDdl,
  );
  if (collisionDrift.length !== 1 || collisionDrift[0].key !== 'public.users.createdat') {
    failures.push('schema-qualified same-name tables were merged');
  }
  return failures;
}

function main() {
  const failures = selftest();
  if (failures.length) {
    console.error('FAIL: Prisma/applied-native-type detector self-test failed:');
    failures.forEach((failure) => console.error(`  ${failure}`));
    process.exit(1);
  }
  if (process.argv.includes('--selftest')) {
    console.log('PASS: CREATE/ALTER/Prisma native-type mutation shapes classified correctly');
    return;
  }
  const schema = readFileSync(SCHEMA_PATH, 'utf8');
  const baseline = readFileSync(BASELINE_PATH, 'utf8');
  const applied = readFileSync(APPLIED_PATH, 'utf8');
  const fields = prismaNativeTypesIn(schema);
  const baselineState = ddlNativeTypesIn(baseline);
  const appliedState = ddlNativeTypesIn(applied, baselineState);
  if (fields.length < MIN_NATIVE_FIELDS || appliedState.tables.size < MIN_APPLIED_TABLES) {
    console.error(
      `FAIL: native-type corpus shrank: ${fields.length} Prisma fields (floor ${MIN_NATIVE_FIELDS}), ` +
      `${appliedState.tables.size} applied tables (floor ${MIN_APPLIED_TABLES})`,
    );
    process.exit(1);
  }
  const drift = nativeTypeDrift(fields, appliedState);
  if (drift.length) {
    console.error('FAIL: Prisma native types disagree with baseline + applied DDL:');
    for (const field of drift) {
      console.error(
        `  ${SCHEMA_PATH}:${field.line}: ${field.key} Prisma=${field.type} applied=${appliedState.types.get(field.key) ?? '<missing/non-native>'}`,
      );
    }
    process.exit(1);
  }
  console.log(
    `PASS: ${fields.length} Prisma date/money native types match ${appliedState.tables.size} applied tables`,
  );
}

if (import.meta.url === `file://${process.argv[1]}`) main();

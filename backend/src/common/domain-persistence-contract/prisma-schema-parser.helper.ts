/**
 * Minimal, dependency-free reader of backend/prisma/schema.prisma for the
 * feature 14 persistence-contract gate (US-14.1). It extracts only the facts
 * the gate checks: table name, schema, scalar columns (with their database
 * names), optionality, unique sets and index names. Pure: callers pass text.
 */

const SCALAR_TYPES = new Set([
  'String',
  'Int',
  'BigInt',
  'Float',
  'Decimal',
  'Boolean',
  'DateTime',
  'Json',
  'Bytes',
]);

export interface PrismaColumn {
  /** Prisma field name. */
  field: string;
  /** Database column name (`@map` wins). */
  column: string;
  type: string;
  optional: boolean;
  list: boolean;
}

export interface PrismaModelFacts {
  model: string;
  /** Database table name (`@@map` wins). */
  table: string;
  schema: string | null;
  columns: PrismaColumn[];
  /** Each unique set as database column names (`@id`, `@unique`, `@@id`, `@@unique`). */
  uniques: string[][];
  /** Every named index/unique map, plus implicit names are not guessed. */
  indexNames: string[];
}

function stripComment(line: string): string {
  const at = line.indexOf('//');
  return at === -1 ? line : line.slice(0, at);
}

/** Split `a, b(sort: Desc), c` at top-level commas and drop modifiers. */
export function parseFieldList(inner: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let current = '';
  for (const ch of inner) {
    if (ch === '(') depth += 1;
    if (ch === ')') depth -= 1;
    if (ch === ',' && depth === 0) {
      parts.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  parts.push(current);
  return parts
    .map((part) => part.replace(/\(.*\)/s, '').trim())
    .filter((part) => part.length > 0);
}

function bracketList(attr: string): string[] {
  const open = attr.indexOf('[');
  if (open === -1) return [];
  let depth = 0;
  for (let i = open; i < attr.length; i += 1) {
    if (attr[i] === '[') depth += 1;
    if (attr[i] === ']') {
      depth -= 1;
      if (depth === 0) return parseFieldList(attr.slice(open + 1, i));
    }
  }
  return [];
}

function mapName(attr: string): string | null {
  const match = /map:\s*"([^"]+)"/.exec(attr);
  return match ? match[1] : null;
}

export function parsePrismaModels(text: string): PrismaModelFacts[] {
  const enums = new Set<string>();
  for (const match of text.matchAll(/^enum\s+(\w+)\s*\{/gm))
    enums.add(match[1]);

  const models: PrismaModelFacts[] = [];
  const blocks = text.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm);
  for (const block of blocks) {
    const model = block[1];
    const fieldToColumn = new Map<string, string>();
    const columns: PrismaColumn[] = [];
    const uniqueFields: string[][] = [];
    const indexNames: string[] = [];
    let table = model;
    let schema: string | null = null;

    for (const rawLine of block[2].split('\n')) {
      const line = stripComment(rawLine).trim();
      if (!line) continue;
      if (line.startsWith('@@')) {
        const mapped = /^@@map\(\s*"([^"]+)"\s*\)/.exec(line);
        if (mapped) table = mapped[1];
        const schemaAttr = /^@@schema\(\s*"([^"]+)"\s*\)/.exec(line);
        if (schemaAttr) schema = schemaAttr[1];
        if (/^@@(unique|id)\s*\(/.test(line))
          uniqueFields.push(bracketList(line));
        if (/^@@(unique|index|id)\s*\(/.test(line)) {
          const name = mapName(line);
          if (name) indexNames.push(name);
        }
        continue;
      }
      const field = /^(\w+)\s+(\w+(?:\([^)]*\))?)(\[\])?(\?)?(.*)$/.exec(line);
      if (!field) continue;
      const [, name, rawType, listMark, optionalMark, attrs] = field;
      const type = rawType.replace(/\(.*\)$/, '');
      const isScalar =
        SCALAR_TYPES.has(type) || enums.has(type) || type === 'Unsupported';
      if (!isScalar || /@relation\b/.test(attrs)) continue;
      const mapped = /@map\(\s*"([^"]+)"\s*\)/.exec(attrs);
      const column = mapped ? mapped[1] : name;
      fieldToColumn.set(name, column);
      columns.push({
        field: name,
        column,
        type,
        optional: optionalMark === '?',
        list: listMark === '[]',
      });
      if (/@(id|unique)\b/.test(attrs)) uniqueFields.push([name]);
    }

    models.push({
      model,
      table,
      schema,
      columns,
      uniques: uniqueFields.map((set) =>
        set.map((name) => fieldToColumn.get(name) ?? name),
      ),
      indexNames,
    });
  }
  return models;
}

export function columnOf(
  model: PrismaModelFacts,
  column: string,
): PrismaColumn | undefined {
  return model.columns.find((c) => c.column === column);
}

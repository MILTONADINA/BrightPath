// INV-VERIFY-024-CLASS: Enumerates every catalogued list read's controller import closure for offset paging arithmetic.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';

/**
 * INV-VERIFY-202 (pre-flight row G4.2, API_DESIGN_SPEC §1): every catalogued
 * GET list read states its paging mode and never pages live rows by offset.
 *
 * The census enumerates the release catalogue's GET bindings, resolves each
 * one's 200 body in backend/openapi.json (unwrapping the `{ success, data }`
 * envelope) and classes it a LIST READ when it takes a paging parameter or
 * answers a bare array. Every list read must:
 *   - carry a required `pagination` field whose enum names only LIVE_KEYSET,
 *     SNAPSHOT or STATIC_BOUNDED (the contract the two grade reads ship);
 *   - bound every page at 100 (`limit` maximum and array maxItems);
 *   - take no offset parameter (page/offset/skip) unless its only mode is
 *     STATIC_BOUNDED or SNAPSHOT;
 *   - reach no offset arithmetic over rows in the module source its
 *     controller imports, unless REVIEWED_OFFSET names that file with a reason.
 * A bare-array list cannot carry the field without a breaking change; it is
 * admitted only from REVIEWED_BARE_ARRAY with its enforced bound.
 */

const MODES = new Set(['LIVE_KEYSET', 'SNAPSHOT', 'STATIC_BOUNDED']);
const MAX_PAGE = 100;
const PAGING_PARAM =
  /^(limit|cursor|after|before|page|offset|skip)$|_(after|before|cursor)$/;
const OFFSET_PARAM = /^(page|offset|skip)$/;
/**
 * Offset arithmetic over rows, in any form: `(page - 1) * n`, `page * n`,
 * a Prisma `skip:` computed from anything but the literal 0 or 1 (or a
 * ternary between them) that a cursor seek uses (`skip: page * limit`,
 * `skip: offset`, `skip: slice.skip`), and SQL `OFFSET ${...}` or a
 * positional `OFFSET $n`. Matched over code with comments removed.
 */
export const OFFSET_SOURCE: readonly RegExp[] = [
  /\(\s*[\w.(), ]*\bpage\b[\w.(), ]*-\s*1\s*\)\s*\*/,
  /\bpage[ \t]*\*[ \t]*[\w(]/,
  /\bskip[ \t]*:[ \t]*(?!(?:[01]|number|string|boolean)\b)(?![\w.]+[ \t]*\?[ \t]*[01][ \t]*:[ \t]*[01]\b)[\w(]/,
  /\bOFFSET\s*\$\{/i,
  /\bOFFSET\s+\$\d/i,
];

/** Source text with block and line comments removed. */
export function codeOf(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\/|(^|[^:'"\w])\/\/.*$/gm, '$1');
}

/** True when the code of `text` computes an offset over rows. */
export function hasOffsetArithmetic(text: string): boolean {
  const code = codeOf(text);
  return OFFSET_SOURCE.some((re) => re.test(code));
}

/** Reviewed bare-array list reads: binding -> why the set is bounded. */
const REVIEWED_BARE_ARRAY: Readonly<Record<string, string>> = {
  'GET /api/v1/auth/web-session/mfa/factors':
    "the caller's own enrolled factors: a provider-bounded per-user set, not a paged collection",
};

/** Reviewed offset arithmetic: `binding|file` -> reason. None today. */
const REVIEWED_OFFSET: Readonly<Record<string, string>> = {};

type Schema = {
  $ref?: string;
  type?: string;
  properties?: Record<string, Schema>;
  required?: string[];
  enum?: string[];
  items?: Schema;
  maxItems?: number;
  maximum?: number;
  allOf?: Schema[];
};
type Parameter = { name: string; in: string; schema?: Schema };
type Operation = {
  parameters?: Parameter[];
  responses?: Record<string, { content?: Record<string, { schema?: Schema }> }>;
};

const BACKEND = resolve(__dirname, '../..');
const openapi = JSON.parse(
  readFileSync(join(BACKEND, 'openapi.json'), 'utf8'),
) as {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
};
const inventory = JSON.parse(
  readFileSync(join(BACKEND, 'operation-catalogue.json'), 'utf8'),
) as { operations: { id: string; source?: string }[] };

function deref(schema: Schema | undefined): Schema | undefined {
  let s = schema;
  while (s?.$ref) s = openapi.components.schemas[s.$ref.split('/').pop()!];
  if (s?.allOf?.length === 1) return deref(s.allOf[0]);
  return s;
}

function bodyOf(op: Operation): Schema | undefined {
  const s = deref(op.responses?.['200']?.content?.['application/json']?.schema);
  return s?.properties?.data && s.properties.success
    ? deref(s.properties.data)
    : s;
}

/**
 * Relative-import closure of a controller over all of backend/src: offset
 * arithmetic in a shared helper outside the controller's own module directory
 * pages the list exactly as if it were inline.
 */
export function collectModuleSourceFiles(controller: string): string[] {
  const root = join(BACKEND, 'src');
  const seen = new Set<string>();
  const queue = [join(BACKEND, '..', controller)];
  while (queue.length) {
    const file = queue.shift()!;
    if (seen.has(file) || !existsSync(file)) continue;
    seen.add(file);
    const text = readFileSync(file, 'utf8');
    for (const m of text.matchAll(/from\s+'(\.{1,2}\/[^']+)'/g)) {
      const target = resolve(dirname(file), m[1]) + '.ts';
      if (target.startsWith(root + '/')) queue.push(target);
    }
  }
  return [...seen];
}

export interface ListReadCensus {
  binding: string;
  violations: string[];
}

export function censusOf(binding: string): ListReadCensus | null {
  const path = binding.slice(4).replace(/:(\w+)/g, '{$1}');
  const op = openapi.paths[path]?.get;
  if (!op) return null;
  const query = (op.parameters ?? []).filter((p) => p.in === 'query');
  const body = bodyOf(op);
  const paged = query.some((p) => PAGING_PARAM.test(p.name));
  const bare = body?.type === 'array';
  if (!paged && !bare) return null;
  const violations: string[] = [];
  if (bare) {
    if (!REVIEWED_BARE_ARRAY[binding]) violations.push('BARE_ARRAY');
    return { binding, violations };
  }
  const mode = deref(body?.properties?.pagination);
  const modes = mode?.enum ?? [];
  if (
    !body?.required?.includes('pagination') ||
    modes.length === 0 ||
    modes.some((m) => !MODES.has(m))
  )
    violations.push('NO_MODE');
  const limit = query.find((p) => p.name === 'limit');
  if (limit && !(Number(limit.schema?.maximum) <= MAX_PAGE))
    violations.push('PAGE_SIZE');
  for (const prop of Object.values(body?.properties ?? {})) {
    const p = deref(prop);
    if (p?.type === 'array' && (p.maxItems ?? 0) > MAX_PAGE)
      violations.push('PAGE_SIZE');
  }
  const offsetOk = modes.length > 0 && modes.every((m) => m !== 'LIVE_KEYSET');
  if (query.some((p) => OFFSET_PARAM.test(p.name)) && !offsetOk)
    violations.push('OFFSET_PARAM');
  const source = inventory.operations.find(
    (o) => o.id === `backend:${binding}`,
  )?.source;
  if (!source) violations.push('NO_SOURCE');
  else
    for (const file of collectModuleSourceFiles(source)) {
      const rel = file.slice(join(BACKEND, '..').length + 1);
      if (
        hasOffsetArithmetic(readFileSync(file, 'utf8')) &&
        !REVIEWED_OFFSET[`${binding}|${rel}`]
      )
        violations.push(`OFFSET_SOURCE ${rel}`);
    }
  return { binding, violations };
}

const GET_BINDINGS = [
  ...new Set(
    RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding).filter((b) =>
      b.startsWith('GET '),
    ),
  ),
].sort();
const LIST_READS = GET_BINDINGS.map(censusOf).filter(
  (c): c is ListReadCensus => c !== null,
);

describe('INV-VERIFY-202 catalogued list reads state their paging mode', () => {
  it('enumerates a non-vacuous set that includes the reference grade reads', () => {
    expect(GET_BINDINGS.length).toBeGreaterThanOrEqual(45);
    expect(LIST_READS.length).toBeGreaterThanOrEqual(16);
    const bindings = LIST_READS.map((c) => c.binding);
    expect(bindings).toContain(
      'GET /api/v1/academic-publication/grades/published',
    );
    expect(bindings).toContain('GET /api/v1/security/lockouts');
    expect(bindings).toContain('GET /api/v1/assets/stores/alerts');
  });

  it('every list read states a mode, pages at most 100 and never offsets live rows', () => {
    const failing = LIST_READS.filter((c) => c.violations.length > 0).map(
      (c) => `${c.binding}: ${c.violations.join(', ')}`,
    );
    expect(failing).toEqual([]);
  });

  it('every reviewed exception still names a catalogued list read', () => {
    const bindings = new Set(LIST_READS.map((c) => c.binding));
    for (const binding of Object.keys(REVIEWED_BARE_ARRAY))
      expect(bindings.has(binding)).toBe(true);
    for (const key of Object.keys(REVIEWED_OFFSET))
      expect(bindings.has(key.split('|')[0])).toBe(true);
  });
});

describe('INV-VERIFY-202 offset census recognizes every offset form', () => {
  it.each([
    'skip: (page - 1) * take,',
    'skip: page * limit,',
    'skip: offset,',
    'skip: pageSlice.skip,',
    'const from = (query.page - 1) * limit;',
    'const from = page * pageSize;',
    'sql`SELECT 1 OFFSET ${from}`',
    "'SELECT 1 LIMIT $2 OFFSET $3'",
  ])('flags offset arithmetic: %s', (line) => {
    expect(hasOffsetArithmetic(line)).toBe(true);
  });

  it.each([
    '...(after ? { cursor: { id: after }, skip: 1 } : {}),',
    '? { cursor: { id: cursor.id }, skip: cursor.inclusive ? 0 : 1 }',
    'skip: number;',
    '// the next page * n rows are never read',
    ' * another page\n * enters memory',
  ])('admits a cursor seek, a type or a comment: %s', (line) => {
    expect(hasOffsetArithmetic(line)).toBe(false);
  });

  it('follows a controller into shared helpers outside its module directory', () => {
    const files = collectModuleSourceFiles(
      'backend/src/security/security-lockouts.controller.ts',
    ).map((f) => f.slice(join(BACKEND, '..').length + 1));
    expect(files).toContain('backend/src/common/bound-list-cursor.helper.ts');
  });
});

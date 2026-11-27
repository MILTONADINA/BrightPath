/**
 * Feature 39 FR-004: a small, dependency-free validator for the JSON Schema
 * (draft 2020-12) keyword subset the release-control machine schemas use.
 *
 * Pure: no I/O, no clock. Unsupported keywords are refused when a schema is
 * built (assertSupportedSchema) so a schema can never silently weaken by
 * using a keyword this validator ignores.
 */

export type JsonType =
  'object' | 'array' | 'string' | 'integer' | 'number' | 'boolean' | 'null';

export interface JsonSchema {
  $schema?: string;
  $id?: string;
  $ref?: string;
  $defs?: Readonly<Record<string, JsonSchema>>;
  title?: string;
  description?: string;
  type?: JsonType | readonly JsonType[];
  required?: readonly string[];
  properties?: Readonly<Record<string, JsonSchema>>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: 'date-time' | 'uuid';
  enum?: readonly unknown[];
  const?: unknown;
  minimum?: number;
  maximum?: number;
}

export interface SchemaViolation {
  /** JSON pointer of the offending value ('' is the document root). */
  path: string;
  keyword: string;
}

const SUPPORTED_KEYWORDS = new Set([
  '$schema',
  '$id',
  '$ref',
  '$defs',
  'title',
  'description',
  'type',
  'required',
  'properties',
  'additionalProperties',
  'items',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minLength',
  'maxLength',
  'pattern',
  'format',
  'enum',
  'const',
  'minimum',
  'maximum',
]);

const DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Throws when a schema uses a keyword this validator does not enforce. */
export function assertSupportedSchema(schema: JsonSchema, at = '#'): void {
  for (const key of Object.keys(schema)) {
    if (!SUPPORTED_KEYWORDS.has(key))
      throw new Error(`unsupported JSON Schema keyword ${key} at ${at}`);
  }
  for (const [k, sub] of Object.entries(schema.$defs ?? {}))
    assertSupportedSchema(sub, `${at}/$defs/${k}`);
  for (const [k, sub] of Object.entries(schema.properties ?? {}))
    assertSupportedSchema(sub, `${at}/properties/${k}`);
  if (schema.items) assertSupportedSchema(schema.items, `${at}/items`);
  if (typeof schema.additionalProperties === 'object') {
    assertSupportedSchema(
      schema.additionalProperties,
      `${at}/additionalProperties`,
    );
  }
}

function typeOf(value: unknown): JsonType {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  if (typeof value === 'number')
    return Number.isInteger(value) ? 'integer' : 'number';
  return typeof value as JsonType;
}

function typeMatches(expected: JsonSchema['type'], value: unknown): boolean {
  if (expected === undefined) return true;
  const actual = typeOf(value);
  const list = (
    Array.isArray(expected) ? expected : [expected]
  ) as readonly JsonType[];
  return list.some(
    (t) => t === actual || (t === 'number' && actual === 'integer'),
  );
}

function resolveRef(root: JsonSchema, ref: string): JsonSchema {
  const prefix = '#/$defs/';
  const def = ref.startsWith(prefix)
    ? root.$defs?.[ref.slice(prefix.length)]
    : undefined;
  if (!def) throw new Error(`unresolvable $ref ${ref}`);
  return def;
}

function pointer(path: string, key: string | number): string {
  return `${path}/${String(key).replace(/~/g, '~0').replace(/\//g, '~1')}`;
}

/** Validate a value against a schema; returns every violation found. */
export function validateJsonSchema(
  schema: JsonSchema,
  value: unknown,
): SchemaViolation[] {
  const out: SchemaViolation[] = [];
  walk(schema, schema, value, '', out);
  return out;
}

function walk(
  root: JsonSchema,
  schema: JsonSchema,
  value: unknown,
  path: string,
  out: SchemaViolation[],
): void {
  const s = schema.$ref ? resolveRef(root, schema.$ref) : schema;
  if (value === undefined) return;
  if (!typeMatches(s.type, value)) {
    out.push({ path, keyword: 'type' });
    return;
  }
  if (s.const !== undefined && value !== s.const)
    out.push({ path, keyword: 'const' });
  if (s.enum && !s.enum.includes(value)) out.push({ path, keyword: 'enum' });
  if (typeof value === 'string') walkString(s, value, path, out);
  if (typeof value === 'number') {
    if (s.minimum !== undefined && value < s.minimum)
      out.push({ path, keyword: 'minimum' });
    if (s.maximum !== undefined && value > s.maximum)
      out.push({ path, keyword: 'maximum' });
  }
  if (Array.isArray(value)) walkArray(root, s, value, path, out);
  else if (value !== null && typeof value === 'object')
    walkObject(root, s, value as Record<string, unknown>, path, out);
}

function walkString(
  s: JsonSchema,
  value: string,
  path: string,
  out: SchemaViolation[],
): void {
  if (s.minLength !== undefined && value.length < s.minLength)
    out.push({ path, keyword: 'minLength' });
  if (s.maxLength !== undefined && value.length > s.maxLength)
    out.push({ path, keyword: 'maxLength' });
  if (s.pattern !== undefined && !new RegExp(s.pattern, 'u').test(value))
    out.push({ path, keyword: 'pattern' });
  if (
    s.format === 'date-time' &&
    !(DATE_TIME.test(value) && Number.isFinite(Date.parse(value)))
  ) {
    out.push({ path, keyword: 'format' });
  }
  if (s.format === 'uuid' && !UUID.test(value))
    out.push({ path, keyword: 'format' });
}

function walkArray(
  root: JsonSchema,
  s: JsonSchema,
  value: unknown[],
  path: string,
  out: SchemaViolation[],
): void {
  if (s.minItems !== undefined && value.length < s.minItems)
    out.push({ path, keyword: 'minItems' });
  if (s.maxItems !== undefined && value.length > s.maxItems)
    out.push({ path, keyword: 'maxItems' });
  if (s.uniqueItems) {
    const seen = new Set(value.map((v) => JSON.stringify(v)));
    if (seen.size !== value.length) out.push({ path, keyword: 'uniqueItems' });
  }
  if (s.items)
    value.forEach((item, i) =>
      walk(root, s.items as JsonSchema, item, pointer(path, i), out),
    );
}

function walkObject(
  root: JsonSchema,
  s: JsonSchema,
  value: Record<string, unknown>,
  path: string,
  out: SchemaViolation[],
): void {
  for (const key of s.required ?? []) {
    if (value[key] === undefined)
      out.push({ path: pointer(path, key), keyword: 'required' });
  }
  const props = s.properties ?? {};
  for (const [key, child] of Object.entries(value)) {
    const sub = props[key];
    if (sub) walk(root, sub, child, pointer(path, key), out);
    else if (s.additionalProperties === false)
      out.push({ path: pointer(path, key), keyword: 'additionalProperties' });
    else if (typeof s.additionalProperties === 'object')
      walk(root, s.additionalProperties, child, pointer(path, key), out);
  }
}

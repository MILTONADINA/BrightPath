import type { Type } from '@nestjs/common';
import { declaredResponseKeys } from '../validation/response-projection';

/**
 * INV-CONTRACT-023 test support: prove that the object a handler (or its
 * service with the real mapper) returns has EXACTLY the shape its published
 * response DTO declares, so the OpenAPI schema cannot drift from the code.
 *
 * The value is compared in its wire form (`JSON.parse(JSON.stringify(v))`),
 * so a `Date` the DTO calls a string, a `Prisma.Decimal` or a `bigint` cannot
 * pass by accident. For every declared property it checks presence (required
 * unless `required: false`), `null` only where `nullable: true`, the declared
 * scalar type/format/enum, and recurses into nested DTO classes and arrays.
 * Every key the DTO does not declare is reported.
 *
 * Usage: `expect(responseShapeMismatches(MyView, await service.op(...))).toEqual([])`.
 */

const MODEL_PROPERTIES = 'swagger/apiModelProperties';

interface PropertyMetadata {
  type?: unknown;
  isArray?: boolean;
  required?: boolean;
  nullable?: boolean;
  format?: string;
  enum?: unknown[];
}

type Plain = Record<string, unknown>;

const DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isPlain(value: unknown): value is Plain {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Resolve `type: X`, `type: [X]` and lazy `type: () => X` to one item type. */
function itemType(meta: PropertyMetadata, designType: unknown): unknown {
  let type: unknown = meta.type ?? designType;
  if (Array.isArray(type)) type = type[0];
  if (typeof type === 'function' && type.prototype === undefined) {
    type = (type as () => unknown)();
    if (Array.isArray(type)) type = type[0];
  }
  return type;
}

function isDtoClass(type: unknown): type is Type<unknown> {
  return (
    typeof type === 'function' &&
    declaredResponseKeys(type as Type<unknown>).length > 0
  );
}

function scalarMismatch(
  type: unknown,
  meta: PropertyMetadata,
  value: unknown,
  path: string,
): string[] {
  if (Array.isArray(meta.enum) && !meta.enum.includes(value)) {
    return [`${path}: ${JSON.stringify(value)} is not in the declared enum`];
  }
  const name =
    typeof type === 'function' ? type.name.toLowerCase() : String(type);
  const expected =
    name === 'integer' ? 'number' : name === 'object' ? 'object' : name;
  if (!['string', 'number', 'boolean', 'object'].includes(expected)) {
    // Undeclared or opaque type (`Object`, unions): presence is all we can prove.
    return [];
  }
  if (expected === 'object') {
    return isPlain(value) ? [] : [`${path}: expected an object`];
  }
  if (typeof value !== expected) {
    return [`${path}: expected ${name}, received ${typeof value}`];
  }
  if (name === 'integer' && !Number.isInteger(value)) {
    return [`${path}: expected an integer`];
  }
  if (typeof value === 'string') {
    if (meta.format === 'date-time' && !DATE_TIME.test(value))
      return [`${path}: expected an ISO date-time`];
    if (meta.format === 'date' && !DATE.test(value))
      return [`${path}: expected a YYYY-MM-DD date`];
    if (meta.format === 'uuid' && !UUID.test(value))
      return [`${path}: expected a uuid`];
  }
  return [];
}

function valueMismatches(
  type: unknown,
  meta: PropertyMetadata,
  value: unknown,
  path: string,
): string[] {
  if (isDtoClass(type)) return objectMismatches(type, value, path);
  return scalarMismatch(type, meta, value, path);
}

function objectMismatches(
  dto: Type<unknown>,
  value: unknown,
  path: string,
): string[] {
  if (!isPlain(value)) return [`${path}: expected an object (${dto.name})`];
  const declared = declaredResponseKeys(dto);
  const problems: string[] = [];
  for (const key of declared) {
    const at = `${path}.${key}`;
    const proto = dto.prototype as object;
    const meta = (Reflect.getMetadata(MODEL_PROPERTIES, proto, key) ??
      {}) as PropertyMetadata;
    if (!(key in value)) {
      if (meta.required !== false) problems.push(`${at}: required but missing`);
      continue;
    }
    const field = value[key];
    if (field === null) {
      if (meta.nullable !== true) problems.push(`${at}: null but not nullable`);
      continue;
    }
    const designType: unknown = Reflect.getMetadata('design:type', proto, key);
    const type = itemType(meta, designType);
    const isArray =
      meta.isArray === true || Array.isArray(meta.type) || designType === Array;
    if (isArray) {
      if (!Array.isArray(field)) {
        problems.push(`${at}: expected an array`);
        continue;
      }
      field.forEach((item, index) =>
        problems.push(...valueMismatches(type, meta, item, `${at}[${index}]`)),
      );
      continue;
    }
    problems.push(...valueMismatches(type, meta, field, at));
  }
  const known = new Set(declared);
  for (const key of Object.keys(value)) {
    if (!known.has(key))
      problems.push(`${path}.${key}: not declared by ${dto.name}`);
  }
  return problems;
}

/**
 * The DTO class a controller handler publishes for its 2xx response
 * (`@ApiOkResponse({ type })` / `@ApiCreatedResponse({ type })`), so a spec
 * binds the route's schema to the value it proves rather than to a DTO it
 * merely imports. Throws when the handler publishes no typed 2xx response.
 */
export function publishedResponseType(
  controller: Type<unknown>,
  handler: string,
): Type<unknown> {
  const method: unknown = (controller.prototype as Record<string, unknown>)[
    handler
  ];
  const responses = (
    typeof method === 'function'
      ? Reflect.getMetadata('swagger/apiResponse', method)
      : undefined
  ) as Record<string, { type?: unknown }> | undefined;
  const typed = Object.entries(responses ?? {})
    .filter(([status]) => /^2\d\d$/.test(status))
    .map(([, response]) => response.type)
    .filter(isDtoClass);
  if (typed.length !== 1) {
    throw new Error(
      `${controller.name}.${handler} publishes ${typed.length} typed 2xx responses`,
    );
  }
  return typed[0];
}

/** Every way `value` (in wire form) differs from what `dto` declares; empty when exact. */
export function responseShapeMismatches(
  dto: Type<unknown>,
  value: unknown,
): string[] {
  const wire: unknown =
    value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  return objectMismatches(dto, wire, '$');
}

/**
 * The one-call proof for a route: the DTO `controller.handler` publishes, and
 * every way `value` (what that handler's service returned) differs from it.
 */
export function routeResponseMismatches(
  controller: Type<unknown>,
  handler: string,
  value: unknown,
): string[] {
  return responseShapeMismatches(
    publishedResponseType(controller, handler),
    value,
  );
}

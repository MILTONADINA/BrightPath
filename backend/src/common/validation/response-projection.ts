import { applyDecorators, SetMetadata, Type } from '@nestjs/common';
import { ApiCreatedResponse, ApiOkResponse } from '@nestjs/swagger';

/**
 * Feature 53 FR-006 / US-53.2: an operation that opts in returns EXACTLY its
 * response DTO. The interceptor projects the handler result onto the keys the
 * DTO declares through Swagger metadata (explicit allow-list, never a spread
 * of a persistence row), so a column added to a Prisma row cannot ride along.
 */
export const RESPONSE_DTO_KEY = 'brightpath:response-dto';

const MODEL_PROPERTIES_ARRAY = 'swagger/apiModelPropertiesArray';
const MODEL_PROPERTIES = 'swagger/apiModelProperties';

interface PropertyMetadata {
  type?: unknown;
  isArray?: boolean;
  format?: unknown;
}

type PlainObject = Record<string, unknown>;

/** A record to project: plain row or DTO instance; never a Date or array. */
function isRecord(value: unknown): value is PlainObject {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

export function declaredResponseKeys(dto: Type<unknown>): string[] {
  const raw: unknown = Reflect.getMetadata(
    MODEL_PROPERTIES_ARRAY,
    dto.prototype as object,
  );
  return Array.isArray(raw)
    ? raw.map((entry: string) => entry.replace(/^:/, ''))
    : [];
}

/** The nested DTO class a property declares, if any (lazy arrow or class). */
function nestedDto(dto: Type<unknown>, key: string): Type<unknown> | undefined {
  const meta = Reflect.getMetadata(
    MODEL_PROPERTIES,
    dto.prototype as object,
    key,
  ) as PropertyMetadata | undefined;
  let type: unknown = Array.isArray(meta?.type) ? meta.type[0] : meta?.type;
  if (typeof type === 'function' && type.prototype === undefined) {
    type = (type as () => unknown)();
    if (Array.isArray(type)) type = type[0];
  }
  return typeof type === 'function' &&
    declaredResponseKeys(type as Type<unknown>).length > 0
    ? (type as Type<unknown>)
    : undefined;
}

export function projectResponse(dto: Type<unknown>, value: unknown): unknown {
  if (Array.isArray(value))
    return value.map((item) => projectResponse(dto, item));
  if (!isRecord(value)) return value;
  const out: PlainObject = {};
  for (const key of declaredResponseKeys(dto)) {
    if (!(key in value)) continue;
    const nested = nestedDto(dto, key);
    out[key] = nested
      ? projectResponse(nested, value[key])
      : calendarDate(dto, key, value[key]);
  }
  return out;
}

/**
 * INV-VERIFY-078: a property the DTO declares as `format: 'date'` is a calendar
 * day on the wire. A `@db.Date` column reaches here as a UTC-midnight Date, which
 * JSON would print as an instant; print the day the DTO published instead. A
 * string is already the caller's day and passes through unchanged.
 */
function calendarDate(
  dto: Type<unknown>,
  key: string,
  value: unknown,
): unknown {
  if (!(value instanceof Date) || Number.isNaN(value.getTime())) return value;
  const meta = Reflect.getMetadata(
    MODEL_PROPERTIES,
    dto.prototype as object,
    key,
  ) as PropertyMetadata | undefined;
  return meta?.format === 'date' ? value.toISOString().slice(0, 10) : value;
}

/** Dotted paths of every key present in `value` that the DTO does not declare. */
export function undeclaredResponseKeys(
  dto: Type<unknown>,
  value: unknown,
  prefix = '',
): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) =>
      undeclaredResponseKeys(
        dto,
        item,
        prefix ? `${prefix}.${index}` : String(index),
      ),
    );
  }
  if (!isRecord(value)) return [];
  const declared = new Set(declaredResponseKeys(dto));
  const extra: string[] = [];
  for (const key of Object.keys(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (!declared.has(key)) {
      extra.push(path);
      continue;
    }
    const nested = nestedDto(dto, key);
    if (nested) extra.push(...undeclaredResponseKeys(nested, value[key], path));
  }
  return extra;
}

/**
 * Projection only, for a route whose Swagger response is already declared
 * (for example with several documented statuses).
 */
export function ProjectResponseOnto(
  dto: Type<unknown>,
): MethodDecorator & ClassDecorator {
  return SetMetadata(RESPONSE_DTO_KEY, dto);
}

/**
 * Binds the route's response DTO: documents it in OpenAPI and makes the
 * ResponseInterceptor project onto it. One declaration, so the published
 * schema and the wire body cannot drift apart.
 */
export function ProjectedResponse(
  dto: Type<unknown>,
  options: { created?: boolean; description?: string } = {},
): MethodDecorator & ClassDecorator {
  const description = options.description ?? 'Success';
  return applyDecorators(
    SetMetadata(RESPONSE_DTO_KEY, dto),
    options.created
      ? ApiCreatedResponse({ type: dto, description })
      : ApiOkResponse({ type: dto, description }),
  );
}

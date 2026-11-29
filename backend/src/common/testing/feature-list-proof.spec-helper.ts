import type { Type } from '@nestjs/common';
import { getMetadataStorage } from 'class-validator';
import {
  censusRoutes,
  pipeRefusal,
  reachableDtos,
  type CensusRoute,
} from './feature-route-dto-census.spec-helper';

/**
 * Spec-only support for a feature's FR-002 (BP-GLOBAL-AC-002) list and
 * vocabulary proof. The route census reads metadata only; this drives the REAL
 * list code against a keyset store double holding cap+1 matching rows, and
 * checks every enumerated DTO input against the real strict pipe.
 */
type Ctor = Type<unknown>;
type InputKind = 'body' | 'query' | 'param';

const PAGE_MAX = 100;
const OUT_OF_VOCABULARY = 'bp_not_in_vocabulary';
/** IsIn / IsEnum, or Equals for a one-value vocabulary (an acknowledgement). */
const CLOSED_VALIDATORS = ['isIn', 'isEnum', 'equals'];
const CURSOR_KEYS = ['next_cursor', 'nextCursor'];
/** Field names that name a closed vocabulary even without Swagger `enum`. */
const VOCABULARY_NAME = /(^|_)(status|state|kind|direction|outcome|decision)$/;

function swaggerKeys(cls: Ctor): string[] {
  const keys =
    (Reflect.getMetadata(
      'swagger/apiModelPropertiesArray',
      cls.prototype as object,
    ) as string[] | undefined) ?? [];
  return keys.map((k) => k.replace(/^:/, ''));
}

interface SwaggerMeta {
  isArray?: boolean;
  enum?: unknown;
  type?: unknown;
}

function swaggerMeta(cls: Ctor, prop: string): SwaggerMeta {
  return (
    (Reflect.getMetadata(
      'swagger/apiModelProperties',
      cls.prototype as object,
      prop,
    ) as SwaggerMeta | undefined) ?? {}
  );
}

function responseKeys(route: CensusRoute): string[] {
  const type = route.responseType;
  if (!type) return [];
  return swaggerKeys(type).flatMap((prop) => {
    const nested = swaggerMeta(type, prop).type;
    return typeof nested === 'function' && !Array.isArray(nested)
      ? [prop, ...swaggerKeys(nested as Ctor)]
      : [prop];
  });
}

function hasCollection(route: CensusRoute): boolean {
  const type = route.responseType;
  if (!type) return false;
  return swaggerKeys(type).some((prop) => {
    const meta = swaggerMeta(type, prop);
    return meta.isArray === true || Array.isArray(meta.type);
  });
}

/**
 * The GET handlers of the controllers that answer a collection: a response
 * that publishes a cursor, a query that takes a `limit`, or an unpaged
 * response carrying an array on a route that names no single resource.
 * Returned as sorted `Controller.handler` names so a spec can pin the count
 * and fail when a list is added without a driver.
 */
export function listHandlers(controllers: Ctor[]): string[] {
  const names = censusRoutes(controllers)
    .filter((route) => {
      if (route.verb !== 'GET') return false;
      const keys = responseKeys(route);
      const query = route.inputs.find((i) => i.kind === 'query' && i.dto)?.dto;
      const takesLimit = query ? swaggerKeys(query).includes('limit') : false;
      const resource = route.inputs.some((i) => i.kind === 'param');
      return (
        CURSOR_KEYS.some((k) => keys.includes(k)) ||
        takesLimit ||
        (hasCollection(route) && !resource)
      );
    })
    .map((route) => route.id.split(' ')[1]);
  return [...new Set(names)].sort();
}

type Where = Record<string, unknown>;
interface FindManyArgs {
  where?: Where;
  take?: number;
  cursor?: { id: string };
  skip?: number;
}

/**
 * A Prisma `findMany` double over ascending rows: honours the keyset `gt`
 * on `key`, a `cursor` + `skip`, and `take`, and records every `take` it was
 * asked for so a spec can prove the read itself is bounded.
 */
export function keysetTable<Row extends Record<string, unknown>>(
  rows: readonly Row[],
  key: keyof Row & string,
) {
  const takes: number[] = [];
  const findMany = jest.fn((args: FindManyArgs = {}) => {
    takes.push(args.take ?? Number.POSITIVE_INFINITY);
    const gt = (args.where?.[key] as { gt?: unknown } | undefined)?.gt;
    const after = gt as string | number;
    let rest = rows.filter(
      (r) => gt === undefined || (r[key] as string | number) > after,
    );
    if (args.cursor) {
      const at = rows.findIndex((r) => r[key] === args.cursor?.id);
      rest = rows.slice(at + (args.skip ?? 0));
    }
    return Promise.resolve(rest.slice(0, args.take ?? rest.length));
  });
  return { findMany, takes };
}

/** Ascending, comparable uuid-shaped id for the i-th seeded row. */
export function seededId(i: number): string {
  return `00000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`;
}

export interface PageView {
  ids: Array<string | number>;
  /** The handler's own declared completeness, as has-more. */
  hasMore: boolean;
  nextCursor: string | number | null;
  /** Every `take` the real code asked the store for during this request. */
  takes: number[];
}

/** Drives the REAL list code for one request over `total` matching rows. */
export type ListDriver = (
  total: number,
  limit: number | undefined,
  cursor?: string | number,
) => Promise<PageView>;

/**
 * Cap and completeness proof for one list: an oversize limit (101, 1000) still
 * reads and returns at most 100; completeness is truthful at 99, at exactly
 * 100 and at 101 rows; the cursor chain reaches every row exactly once.
 */
export async function proveListPaging(
  label: string,
  drive: ListDriver,
): Promise<void> {
  const cases: Array<[number, number | undefined, number, boolean]> = [
    [99, 100, 99, false],
    [100, 100, 100, false],
    [101, 100, 100, true],
    [101, 101, 100, true],
    [101, 1000, 100, true],
    [250, 1000, 100, true],
  ];
  for (const [total, limit, count, more] of cases) {
    const page = await drive(total, limit);
    expect({
      label,
      total,
      limit,
      returned: page.ids.length,
      hasMore: page.hasMore,
      cursorIsLast:
        page.nextCursor === (more ? page.ids[page.ids.length - 1] : null),
      boundedRead: page.takes.every((t) => t <= PAGE_MAX + 1),
    }).toEqual({
      label,
      total,
      limit,
      returned: count,
      hasMore: more,
      cursorIsLast: true,
      boundedRead: true,
    });
  }
  const dflt = await drive(250, undefined);
  expect({ label, ok: dflt.ids.length <= PAGE_MAX && dflt.hasMore }).toEqual({
    label,
    ok: true,
  });
  const seen: Array<string | number> = [];
  let cursor: string | number | undefined;
  for (let hop = 0; hop < 5; hop += 1) {
    const page = await drive(250, 1000, cursor);
    seen.push(...page.ids);
    if (page.nextCursor === null) break;
    cursor = page.nextCursor;
  }
  expect({ label, reached: seen.length, unique: new Set(seen).size }).toEqual({
    label,
    reached: 250,
    unique: 250,
  });
}

interface ValidationMeta {
  propertyName: string;
  name?: string;
  each?: boolean;
  constraints?: unknown[];
}

function validationMetas(dto: Ctor): ValidationMeta[] {
  return getMetadataStorage().getTargetValidationMetadatas(
    dto,
    '',
    true,
    false,
  );
}

function allowedValues(meta: ValidationMeta): unknown[] {
  const spec = meta.constraints?.[0];
  if (meta.name === 'equals') return [spec];
  if (Array.isArray(spec)) return spec;
  return spec && typeof spec === 'object' ? Object.values(spec) : [];
}

function refusedField(
  error: { getResponse(): unknown } | undefined,
  prop: string,
): string | undefined {
  const body = JSON.stringify(error?.getResponse() ?? {});
  if (body.includes(OUT_OF_VOCABULARY)) return undefined;
  const fields = (
    JSON.parse(body) as {
      details?: { fields?: Array<{ path: string; constraint: string }> };
    }
  ).details?.fields;
  return fields?.find((f) => f.path === prop || f.path.startsWith(`${prop}.`))
    ?.constraint;
}

export interface VocabularyResult {
  /** `Dto.field` of every enumerated input the real pipe was probed on. */
  probed: string[];
  findings: string[];
}

/**
 * Closed vocabularies: an input field is enumerated when Swagger publishes an
 * `enum` for it, it carries IsIn/IsEnum/Equals, or its name is a vocabulary name
 * (status, state, kind, direction, outcome, decision). Each must carry
 * IsIn/IsEnum, and the real strict pipe must refuse a value outside it while
 * admitting the first listed value.
 */
export async function vocabularyFindings(
  routes: CensusRoute[],
): Promise<VocabularyResult> {
  const findings: string[] = [];
  const probed: string[] = [];
  for (const dto of reachableDtos(routes)) {
    const kind: InputKind =
      routes.flatMap((r) => r.inputs).find((i) => i.dto === dto)?.kind ??
      'body';
    const metas = validationMetas(dto);
    const props = new Set([
      ...metas.map((m) => m.propertyName),
      ...swaggerKeys(dto),
    ]);
    for (const prop of props) {
      const closed = metas.find(
        (m) =>
          m.propertyName === prop && CLOSED_VALIDATORS.includes(m.name ?? ''),
      );
      const declared =
        swaggerMeta(dto, prop).enum !== undefined || VOCABULARY_NAME.test(prop);
      const id = `${dto.name}.${prop}`;
      if (!closed) {
        if (declared) findings.push(`${id}: enumerated without IsIn/IsEnum`);
        continue;
      }
      probed.push(id);
      const wrap = (v: unknown) => (closed.each ? [v] : v);
      const bad = await pipeRefusal(dto, kind, {
        [prop]: wrap(OUT_OF_VOCABULARY),
      });
      if (!CLOSED_VALIDATORS.includes(refusedField(bad, prop) ?? ''))
        findings.push(`${id}: out-of-vocabulary value not refused`);
      const first = allowedValues(closed)[0];
      const good = await pipeRefusal(dto, kind, { [prop]: wrap(first) });
      if (first === undefined || refusedField(good, prop) !== undefined)
        findings.push(`${id}: a listed value is refused`);
    }
  }
  return { probed: probed.sort(), findings };
}

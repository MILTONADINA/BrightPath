import { resolve } from 'path';
import { HttpException, RequestMethod, type Type } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import type { MetadataStorage } from 'class-transformer/types/MetadataStorage';
import { getMetadataStorage } from 'class-validator';
import { BrightPathValidationPipe } from '../validation/brightpath-validation.pipe';
import { inspectControllerRoutes } from '../validation/api-dto-errors-route-inspector';
import {
  type DtoProperty,
  scanDtoProperties,
  unboundedKinds,
} from './dto-scan';

/**
 * Spec-only census for a feature's FR-002 (BP-GLOBAL-AC-002) row. It reads the
 * LIVE Nest route metadata of the feature's own controllers and reports every
 * endpoint input that is not a bounded class-validator DTO, every unknown
 * field the strict global pipe would not refuse (or would echo), every list
 * route not capped at 100 with declared completeness, and every route that
 * replaces the strict global pipe. Pure reflection plus the shared pipe.
 */
type Ctor = Type<unknown>;
type InputKind = 'body' | 'query' | 'param';

interface RouteArg {
  index: number;
  data?: unknown;
  pipes?: unknown[];
}

export interface CensusInput {
  kind: InputKind;
  /** Named scalar input (`@Param('id')`), validated only by its own pipe. */
  key?: string;
  piped: boolean;
  /** Whole-object input typed by a class-validator DTO. */
  dto?: Ctor;
}

export interface CensusRoute {
  id: string;
  verb: string;
  inputs: CensusInput[];
  responseType?: Ctor;
  responseIsArray: boolean;
}

const KINDS: Record<string, InputKind> = {
  [RouteParamtypes.BODY]: 'body',
  [RouteParamtypes.QUERY]: 'query',
  [RouteParamtypes.PARAM]: 'param',
};
const COMPLETENESS = ['complete', 'completeness', 'has_more', 'truncated'];
const PROBE_FIELD = 'bp_unknown_probe';
const PROBE_VALUE = 'probe-value-must-not-echo';
const SRC_ROOT = resolve(__dirname, '..', '..');
let dtoIndex: Map<string, DtoProperty[]> | undefined;
/** class-transformer's @Type registry (its cjs build ships no typings). */
const { defaultMetadataStorage } = jest.requireActual<{
  defaultMetadataStorage: MetadataStorage;
}>('class-transformer/cjs/storage');

function validated(cls: unknown): cls is Ctor {
  return (
    typeof cls === 'function' &&
    getMetadataStorage().getTargetValidationMetadatas(cls, '', true, false)
      .length > 0
  );
}

function swaggerProps(cls: Ctor): string[] {
  const keys =
    (Reflect.getMetadata(
      'swagger/apiModelPropertiesArray',
      cls.prototype as object,
    ) as string[] | undefined) ?? [];
  return keys.map((k) => k.replace(/^:/, ''));
}

function routeInputs(controller: Ctor, name: string): CensusInput[] {
  const args =
    (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) as
      Record<string, RouteArg> | undefined) ?? {};
  const types =
    (Reflect.getMetadata(
      'design:paramtypes',
      controller.prototype as object,
      name,
    ) as unknown[] | undefined) ?? [];
  const inputs: CensusInput[] = [];
  for (const [key, arg] of Object.entries(args)) {
    const kind = KINDS[key.split(':')[0]];
    if (!kind) continue;
    const metatype = types[arg.index];
    const named = typeof arg.data === 'string';
    inputs.push({
      kind,
      key: named ? (arg.data as string) : undefined,
      piped: (arg.pipes ?? []).length > 0,
      dto: !named && validated(metatype) ? metatype : undefined,
    });
  }
  return inputs;
}

/** The controllers a Nest module (or several) registers, de-duplicated. */
export function moduleControllers(...modules: Ctor[]): Ctor[] {
  const all = modules.flatMap(
    (mod) =>
      (Reflect.getMetadata('controllers', mod) as Ctor[] | undefined) ?? [],
  );
  return [...new Set(all)];
}

export function censusRoutes(controllers: Ctor[]): CensusRoute[] {
  const routes: CensusRoute[] = [];
  for (const controller of controllers) {
    const proto = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      const handler = proto[name];
      if (typeof handler !== 'function') continue;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as
        number | undefined;
      if (method === undefined) continue;
      const responses =
        (Reflect.getMetadata('swagger/apiResponse', handler) as
          Record<string, { type?: unknown; isArray?: boolean }> | undefined) ??
        {};
      const ok = responses['200'] ?? responses['201'];
      const path = String(Reflect.getMetadata(PATH_METADATA, handler));
      routes.push({
        id: `${RequestMethod[method]} ${controller.name}.${name} ${path}`,
        verb: RequestMethod[method],
        inputs: routeInputs(controller, name),
        responseType:
          typeof ok?.type === 'function' ? (ok.type as Ctor) : undefined,
        responseIsArray: ok?.isArray === true,
      });
    }
  }
  return routes;
}

/** Every DTO class reachable from a route input, with nested and parent classes. */
export function reachableDtos(routes: CensusRoute[]): Set<Ctor> {
  const seen = new Set<Ctor>();
  const visit = (cls: Ctor): void => {
    if (seen.has(cls) || !validated(cls)) return;
    seen.add(cls);
    const parent = Object.getPrototypeOf(cls) as unknown;
    if (typeof parent === 'function') visit(parent as Ctor);
    for (const prop of validatedProps(cls)) {
      const t = defaultMetadataStorage.findTypeMetadata(cls, prop);
      const nested: unknown = t?.typeFunction({
        newObject: {},
        object: {},
        property: prop,
      });
      if (typeof nested === 'function') visit(nested as Ctor);
    }
  };
  for (const route of routes)
    for (const input of route.inputs) if (input.dto) visit(input.dto);
  return seen;
}

function validatedProps(cls: unknown): Set<string> {
  return new Set(
    validated(cls)
      ? getMetadataStorage()
          .getTargetValidationMetadatas(cls, '', true, false)
          .map((m) => m.propertyName)
      : [],
  );
}

/** Validated properties a class declares itself (not inherited). */
function ownValidatedProps(cls: Ctor): string[] {
  const inherited = validatedProps(Object.getPrototypeOf(cls));
  return [...validatedProps(cls)].filter((prop) => !inherited.has(prop));
}

function propertiesOf(cls: Ctor): DtoProperty[] {
  dtoIndex ??= scanDtoProperties(SRC_ROOT).reduce((index, property) => {
    const list = index.get(property.className) ?? [];
    list.push(property);
    return index.set(property.className, list);
  }, new Map<string, DtoProperty[]>());
  return dtoIndex.get(cls.name) ?? [];
}

/** The one global pipe, built exactly as app-setup builds it. */
const strictPipe = new BrightPathValidationPipe();

/** The refusal the strict global pipe answers, or undefined when it admits. */
export async function pipeRefusal(
  metatype: Ctor,
  type: InputKind,
  value: Record<string, unknown>,
): Promise<HttpException | undefined> {
  try {
    await strictPipe.transform(value, { type, metatype });
    return undefined;
  } catch (error) {
    if (error instanceof HttpException) return error;
    throw error;
  }
}

function refusesProbe(error: HttpException | undefined): boolean {
  if (!error) return false;
  const body = JSON.stringify(error.getResponse());
  return (
    body.includes(`"constraint":"whitelistValidation"`) &&
    !body.includes(PROBE_VALUE)
  );
}

function swaggerProp(
  cls: Ctor,
  prop: string,
): { isArray?: boolean; maxItems?: number; type?: unknown } {
  return (
    (Reflect.getMetadata(
      'swagger/apiModelProperties',
      cls.prototype as object,
      prop,
    ) as { isArray?: boolean; maxItems?: number; type?: unknown }) ?? {}
  );
}

function arrayProps(cls: Ctor): string[] {
  return swaggerProps(cls).filter((prop) => {
    const meta = swaggerProp(cls, prop);
    return meta.isArray === true || Array.isArray(meta.type);
  });
}

/** True when the pipe refused the limit VALUE (a bound), not an unknown key. */
function refusesLimit(error: HttpException | undefined): boolean {
  const body = error ? JSON.stringify(error.getResponse()) : '';
  return (
    /"path":"limit"/.test(body) &&
    !/"path":"limit"[^}]*"constraint":"whitelistValidation"/.test(body)
  );
}

function declaresCompleteness(props: string[]): boolean {
  return props.some(
    (p) => COMPLETENESS.includes(p) || /_(complete|truncated)$/.test(p),
  );
}

/**
 * A GET route is a list when its response carries a collection and its path
 * names no single resource. A paged list (limit query or next cursor) must
 * refuse a limit above 100 and declare completeness; an unpaged list must
 * declare every collection at most 100 items and declare completeness.
 */
async function pageFindings(route: CensusRoute): Promise<string[]> {
  if (route.verb !== 'GET') return [];
  if (route.responseIsArray) return [`${route.id}: returns a bare array`];
  const type = route.responseType;
  if (!type) return [`${route.id}: response has no typed contract`];
  const query = route.inputs.find((i) => i.kind === 'query' && i.dto)?.dto;
  // Completeness may sit on the page itself or on its nested meta object.
  const props = swaggerProps(type).flatMap((prop) => {
    const nested = swaggerProp(type, prop).type;
    return typeof nested === 'function' && !Array.isArray(nested)
      ? [prop, ...swaggerProps(nested as Ctor)]
      : [prop];
  });
  const resource = route.inputs.some((i) => i.kind === 'param');
  const paged =
    props.includes('next_cursor') ||
    props.includes('nextCursor') ||
    (query !== undefined && swaggerProps(query).includes('limit'));
  const collections = arrayProps(type);
  if (!paged && (resource || collections.length === 0)) return [];
  const out: string[] = [];
  if (!declaresCompleteness(props))
    out.push(`${route.id}: page declares no completeness`);
  const takesLimit =
    query !== undefined && swaggerProps(query).includes('limit');
  if (paged && !takesLimit) {
    out.push(`${route.id}: page size is fixed by the server`);
  } else if (paged && query) {
    const refusal = await pipeRefusal(query, 'query', { limit: '101' });
    if (!refusesLimit(refusal))
      out.push(`${route.id}: page size is not capped at 100`);
  } else {
    for (const prop of collections)
      if (!((swaggerProp(type, prop).maxItems ?? 101) <= 100))
        out.push(`${route.id}: page size is not capped at 100`);
  }
  return out;
}

/**
 * The FR-002 findings of a feature's controllers; an empty list means every
 * endpoint input is a bounded, whitelisted DTO or a piped scalar, the strict
 * pipe refuses an unknown field of every reachable DTO without echoing it,
 * every list is capped at 100 with declared completeness, and no route
 * replaces the strict global pipe.
 */
export async function featureDtoFindings(
  controllers: Ctor[],
): Promise<{ findings: string[]; routes: CensusRoute[]; dtos: Set<Ctor> }> {
  const routes = censusRoutes(controllers);
  const findings: string[] = [];
  for (const route of routes) {
    for (const input of route.inputs) {
      if (input.key !== undefined && !input.piped)
        findings.push(`${route.id}: ${input.kind} ${input.key} has no pipe`);
      if (input.key === undefined && !input.dto)
        findings.push(`${route.id}: ${input.kind} is not a validated DTO`);
    }
    findings.push(...(await pageFindings(route)));
  }
  for (const controller of controllers)
    for (const r of inspectControllerRoutes(controller))
      if (r.policy.takesBody && r.policy.authorityDenylistVersion === null)
        findings.push(`${r.policy.operationId}: replaces the global pipe`);
  const dtos = reachableDtos(routes);
  for (const dto of dtos) {
    const scanned = propertiesOf(dto);
    if (scanned.length === 0 && ownValidatedProps(dto).length > 0)
      findings.push(`${dto.name}: not found by scan`);
    for (const property of scanned)
      for (const kind of unboundedKinds(property))
        findings.push(`${property.id}: ${kind}`);
    const kind =
      routes.flatMap((r) => r.inputs).find((i) => i.dto === dto)?.kind ??
      'body';
    const refusal = await pipeRefusal(dto, kind, {
      [PROBE_FIELD]: PROBE_VALUE,
    });
    if (!refusesProbe(refusal))
      findings.push(`${dto.name}: unknown field not refused or echoed`);
  }
  return { findings, routes, dtos };
}

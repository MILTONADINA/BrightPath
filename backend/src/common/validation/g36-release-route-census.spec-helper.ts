import 'reflect-metadata';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { RequestMethod, type Type } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';

/**
 * PREFLIGHT G3.6: resolves every HTTP binding of the release operation
 * catalogue (the only routes the V1 artifact may serve; listing is not
 * enabling) to its live Nest handler and the request arguments it reads.
 * The committed OpenAPI document names the operation; the handler is then
 * accepted only when its live verb and path metadata equal the binding, so a
 * stale or pinned operationId cannot select the wrong handler. Pure
 * reflection: no request, no database, no tenant data.
 */
export const SRC_ROOT = resolve(__dirname, '..', '..');
const OPENAPI_PATH = resolve(SRC_ROOT, '..', 'openapi.json');
const HTTP_BINDING = /^(GET|POST|PUT|PATCH|DELETE) (\/\S+)$/;
const GLOBAL_PREFIX = '/api/v1';

export type ArgumentSource = 'body' | 'query' | 'param';

export interface RouteArgument {
  source: ArgumentSource;
  /** Undefined for a whole-object binding such as `@Body()`. */
  key: string | undefined;
  metatype: unknown;
  pipeCount: number;
}

export interface ResolvedBinding {
  binding: string;
  requirementId: string;
  operationClass: string;
  controllerName: string;
  handlerName: string;
  file: string;
  controller: Type<unknown>;
  args: RouteArgument[];
  readsRawRequest: boolean;
}

export interface UnresolvedBinding {
  binding: string;
  reason: string;
}

interface OpenApiDocument {
  paths: Record<string, Record<string, { operationId?: string }>>;
}
interface CompiledCatalogue {
  operations: { id: string; surface: string; source: string }[];
}

const SOURCE_BY_TYPE: Partial<Record<number, ArgumentSource>> = {
  [RouteParamtypes.BODY]: 'body',
  [RouteParamtypes.QUERY]: 'query',
  [RouteParamtypes.PARAM]: 'param',
};

function controllerFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) controllerFiles(full, out);
    else if (/\.(controller|gateway)\.ts$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Files that declare a class name or pin an operationId, from source text. */
let sourceIndex: Map<string, Set<string>> | undefined;
function candidateFiles(operationId: string): string[] {
  if (!sourceIndex) {
    const index = new Map<string, Set<string>>();
    const add = (key: string, file: string): void => {
      const set = index.get(key) ?? new Set<string>();
      set.add(file);
      index.set(key, set);
    };
    for (const file of controllerFiles(SRC_ROOT)) {
      const text = readFileSync(file, 'utf8');
      for (const m of text.matchAll(/export class (\w+)/g))
        add(`class:${m[1]}`, file);
      for (const m of text.matchAll(/operationId: '([\w-]+)'/g))
        add(`op:${m[1]}`, file);
    }
    sourceIndex = index;
  }
  const [className] = operationId.split('_');
  return [
    ...(sourceIndex.get(`op:${operationId}`) ?? []),
    ...(sourceIndex.get(`class:${className}`) ?? []),
  ];
}

function joinPath(...parts: unknown[]): string {
  const segments = parts
    .flatMap((part) =>
      Array.isArray(part) ? (part as unknown[]).slice(0, 1) : [part],
    )
    .filter((segment): segment is string => typeof segment === 'string')
    .map((segment) => segment.replace(/^\/+|\/+$/g, ''))
    .filter((segment) => segment.length > 0);
  return `${GLOBAL_PREFIX}/${segments.join('/')}`;
}

export function readArguments(
  controller: Type<unknown>,
  handlerName: string,
): { args: RouteArgument[]; readsRawRequest: boolean } {
  const meta =
    (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, handlerName) as
      | Record<string, { index: number; data?: unknown; pipes?: unknown[] }>
      | undefined) ?? {};
  const types =
    (Reflect.getMetadata(
      'design:paramtypes',
      controller.prototype as object,
      handlerName,
    ) as unknown[] | undefined) ?? [];
  const args: RouteArgument[] = [];
  let readsRawRequest = false;
  for (const [key, value] of Object.entries(meta)) {
    const type = Number(key.split(':')[0]);
    if (type === Number(RouteParamtypes.REQUEST)) readsRawRequest = true;
    const source = SOURCE_BY_TYPE[type];
    if (!source) continue;
    args.push({
      source,
      key: typeof value.data === 'string' ? value.data : undefined,
      metatype: types[value.index],
      pipeCount: (value.pipes ?? []).length,
    });
  }
  return { args, readsRawRequest };
}

interface FoundHandler {
  controller: Type<unknown>;
  controllerName: string;
  handlerName: string;
}

/** The exported controller class and handler whose live route equals the binding. */
function findHandler(
  loaded: Record<string, unknown>,
  verb: string,
  route: string,
): FoundHandler | undefined {
  for (const [controllerName, value] of Object.entries(loaded)) {
    if (typeof value !== 'function') continue;
    const controller = value as Type<unknown>;
    const base: unknown = Reflect.getMetadata(PATH_METADATA, controller);
    if (base === undefined) continue;
    const prototype = controller.prototype as Record<string, unknown>;
    for (const handlerName of Object.getOwnPropertyNames(prototype)) {
      const handler = prototype[handlerName];
      if (typeof handler !== 'function') continue;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as
        number | undefined;
      if (method === undefined || RequestMethod[method] !== verb) continue;
      const path = joinPath(base, Reflect.getMetadata(PATH_METADATA, handler));
      if (path === route) return { controller, controllerName, handlerName };
    }
  }
  return undefined;
}

/** Every HTTP binding in the catalogue, resolved to its handler or explained. */
export async function resolveCatalogueBindings(): Promise<{
  resolved: ResolvedBinding[];
  unresolved: UnresolvedBinding[];
}> {
  const doc = JSON.parse(readFileSync(OPENAPI_PATH, 'utf8')) as OpenApiDocument;
  // Amendment 6: the ten internal cron bindings deliberately remain excluded
  // from public OpenAPI. Their canonical compiled inventory names the source;
  // findHandler still verifies the live verb/path, with no unresolved exemption.
  const compiled = JSON.parse(
    readFileSync(resolve(SRC_ROOT, '..', 'operation-catalogue.json'), 'utf8'),
  ) as CompiledCatalogue;
  const resolved: ResolvedBinding[] = [];
  const unresolved: UnresolvedBinding[] = [];
  for (const entry of RELEASE_CATALOGUE_ENTRIES) {
    const match = HTTP_BINDING.exec(entry.binding);
    if (!match) continue;
    const [, verb, route] = match;
    const openApiPath = route.replace(/:(\w+)/g, '{$1}');
    const operationId =
      doc.paths[openApiPath]?.[verb.toLowerCase()]?.operationId;
    let found: FoundHandler | undefined;
    let file = '';
    const internalSources =
      entry.operation_class === 'SCHEDULED_JOB'
        ? compiled.operations
            .filter(
              (operation) =>
                operation.surface === 'backend-http' &&
                operation.id === `backend:${entry.binding}`,
            )
            .map((operation) =>
              resolve(
                SRC_ROOT,
                operation.source.replace(/^backend\/src\//, ''),
              ),
            )
        : [];
    for (const candidate of operationId
      ? candidateFiles(operationId)
      : internalSources) {
      // Dynamic load: the census must read the live decorators of this file.
      found = findHandler(
        (await import(candidate)) as Record<string, unknown>,
        verb,
        route,
      );
      if (found) {
        file = candidate;
        break;
      }
    }
    if (!found) {
      unresolved.push({
        binding: entry.binding,
        reason: operationId ?? 'no OpenAPI operation',
      });
      continue;
    }
    resolved.push({
      binding: entry.binding,
      requirementId: entry.requirement_id,
      operationClass: entry.operation_class,
      ...found,
      file: file.slice(SRC_ROOT.length + 1),
      ...readArguments(found.controller, found.handlerName),
    });
  }
  return { resolved, unresolved };
}

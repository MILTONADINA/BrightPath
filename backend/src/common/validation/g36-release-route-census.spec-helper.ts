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
 * stale or pinned operationId cannot select the wrong handler. A binding with
 * no OpenAPI operation (a machine route such as a scheduled trigger) resolves
 * only to a controller excluded from OpenAPI by `@ApiExcludeController()`, and
 * only when exactly one such handler matches. Pure reflection: no request, no
 * database, no tenant data.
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

/** Controllers excluded from OpenAPI, the only home of an undocumented route. */
let excludedFiles: string[] | undefined;
function openApiExcludedFiles(): string[] {
  excludedFiles ??= controllerFiles(SRC_ROOT).filter((file) =>
    readFileSync(file, 'utf8').includes('@ApiExcludeController()'),
  );
  return excludedFiles;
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
    for (const candidate of operationId ? candidateFiles(operationId) : []) {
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
    if (!operationId) {
      const matches: { candidate: string; hit: FoundHandler }[] = [];
      for (const candidate of openApiExcludedFiles()) {
        const hit = findHandler(
          (await import(candidate)) as Record<string, unknown>,
          verb,
          route,
        );
        if (hit) matches.push({ candidate, hit });
      }
      if (matches.length === 1) {
        found = matches[0].hit;
        file = matches[0].candidate;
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

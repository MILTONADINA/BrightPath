import { readdirSync, readFileSync } from 'fs';
import { join, resolve } from 'path';
import { isDeepStrictEqual } from 'util';
import type { Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { RequestMethod } from '@nestjs/common';
import { API_OPERATIONS } from '../../../../packages/shared/src/api/generated/operations';

/**
 * Spec-only scan for a feature's FR-008 (BP-GLOBAL-AC-013) row: which of the
 * feature's controller base paths the generated client projections mention.
 * The TypeScript projection is packages/shared/src (consumed by the portal as
 * @brightpath/shared/api); the Dart projection is packages/dart-sdk/lib.
 */
const REPO_ROOT = resolve(__dirname, '..', '..', '..', '..');
export const TS_PROJECTION_ROOT = join(REPO_ROOT, 'packages', 'shared', 'src');
export const DART_PROJECTION_ROOT = join(
  REPO_ROOT,
  'packages',
  'dart-sdk',
  'lib',
);

function filesUnder(dir: string, ext: RegExp): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const target = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesUnder(target, ext));
    else if (ext.test(entry.name)) out.push(target);
  }
  return out;
}

function segment(value: unknown): string {
  const first = Array.isArray(value) ? (value[0] as unknown) : value;
  return typeof first === 'string' ? first.replace(/^\/+|\/+$/g, '') : '';
}

/**
 * The published OpenAPI paths of the feature's routes (`/api/v1` prefix,
 * `:param` as `{param}`), exactly as a generated client names them.
 */
export function featureApiPaths(controllers: Type<unknown>[]): string[] {
  const paths = new Set<string>();
  for (const controller of controllers) {
    const base = segment(Reflect.getMetadata(PATH_METADATA, controller));
    const proto = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      const handler = proto[name];
      if (typeof handler !== 'function') continue;
      if (Reflect.getMetadata(METHOD_METADATA, handler) === undefined) continue;
      const route = segment(Reflect.getMetadata(PATH_METADATA, handler));
      const joined = ['api/v1', base, route].filter((p) => p.length > 0);
      paths.add(`/${joined.join('/')}`.replace(/:(\w+)/g, '{$1}'));
    }
  }
  return [...paths].sort();
}

/** The needles (API paths) that a projection's source files mention. */
export function projectionMentions(
  root: string,
  needles: readonly string[],
): string[] {
  const text = filesUnder(root, /\.(ts|dart)$/)
    .map((f) => readFileSync(f, 'utf8'))
    .join('\n');
  return needles.filter((needle) => text.includes(needle));
}

export interface FeatureOperation {
  operationId: string;
  method: string;
  path: string;
}

/**
 * The operations (operationId, method, published path) of a feature's
 * controllers, named exactly as the OpenAPI export names them
 * (`<Controller>_<handler>`).
 */
export function featureOperations(
  controllers: Type<unknown>[],
): FeatureOperation[] {
  const out: FeatureOperation[] = [];
  for (const controller of controllers) {
    const base = segment(Reflect.getMetadata(PATH_METADATA, controller));
    const proto = controller.prototype as Record<string, unknown>;
    for (const name of Object.getOwnPropertyNames(proto)) {
      const handler = proto[name];
      if (typeof handler !== 'function') continue;
      const method = Reflect.getMetadata(METHOD_METADATA, handler) as
        RequestMethod | undefined;
      if (method === undefined) continue;
      const route = segment(Reflect.getMetadata(PATH_METADATA, handler));
      const joined = ['api/v1', base, route].filter((p) => p.length > 0);
      out.push({
        operationId: `${controller.name}_${name}`,
        method: RequestMethod[method],
        path: `/${joined.join('/')}`.replace(/:(\w+)/g, '{$1}'),
      });
    }
  }
  return out.sort((a, b) => a.operationId.localeCompare(b.operationId));
}

interface OpenApiOperation {
  operationId?: string;
  tags?: string[];
  [key: string]: unknown;
}
type OpenApiDocument = Record<string, Record<string, OpenApiOperation>>;

/** operationId -> OpenAPI method, path and vocabulary, read from backend/openapi.json. */
function openApiVocabulary(): Map<string, unknown> {
  const doc = JSON.parse(
    readFileSync(join(REPO_ROOT, 'backend', 'openapi.json'), 'utf8'),
  ) as { paths: OpenApiDocument };
  const out = new Map<string, unknown>();
  for (const [path, item] of Object.entries(doc.paths)) {
    for (const [method, op] of Object.entries(item)) {
      if (typeof op.operationId !== 'string') continue;
      const extensions = Object.fromEntries(
        Object.keys(op)
          .filter((k) => k.startsWith('x-'))
          .sort()
          .map((k) => [k, op[k]]),
      );
      out.set(op.operationId, {
        method: method.toUpperCase(),
        path,
        tags: op.tags ?? [],
        extensions,
      });
    }
  }
  return out;
}

/**
 * Operations of the feature that the generated TypeScript table
 * (packages/shared/src/api/generated/operations.ts) does not carry with the
 * same method, path, tags and `x-*` vocabulary as backend/openapi.json, or
 * whose controller route differs from the OpenAPI document. Empty when the
 * projection carries the feature unchanged.
 */
export function tsProjectionProblems(operations: FeatureOperation[]): string[] {
  const openApi = openApiVocabulary();
  const table: Readonly<
    Record<
      string,
      {
        method: string;
        path: string;
        tags: readonly string[];
        extensions?: object;
      }
    >
  > = API_OPERATIONS;
  const problems: string[] = [];
  for (const op of operations) {
    const expected = openApi.get(op.operationId) as
      { method: string; path: string } | undefined;
    if (!expected) {
      problems.push(`${op.operationId}: absent from backend/openapi.json`);
      continue;
    }
    if (expected.method !== op.method || expected.path !== op.path) {
      problems.push(`${op.operationId}: controller route differs from OpenAPI`);
    }
    const entry = table[op.operationId];
    if (!entry) {
      problems.push(
        `${op.operationId}: absent from the generated TypeScript table`,
      );
      continue;
    }
    const carried = { ...entry, extensions: entry.extensions ?? {} };
    if (!isDeepStrictEqual(carried, expected)) {
      problems.push(`${op.operationId}: TypeScript table differs from OpenAPI`);
    }
  }
  return problems;
}
